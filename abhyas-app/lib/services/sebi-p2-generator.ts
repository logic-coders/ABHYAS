import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import {
  SEBI_P2_SUBJECTS,
  SEBI_PAPER_META,
  SebiSubjectDefinition,
  getSebiP2DailyCounts,
} from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { safeJsonParse } from '@/lib/services/gemini';
import { sanitizeNonCodeMath } from '@/lib/utils/math-format';
import {
  buildNumericSkeleton,
  checkQuestionDuplicate,
  DedupReferenceRecord,
  extractSemanticTokens,
  generateEmbeddingsBatch,
  normalizeQuestionFingerprint,
} from '@/lib/services/question-dedup';
import { getSebiCurriculumDay } from '@/lib/services/sebi-curriculum';
import {
  callGeminiSebi,
  CandidateSebiP1Question,
  hasNonItLeak,
  hasSebiArtifacts,
  sanitizeFiveOptions,
  verifySebiP1TwoPass,
} from '@/lib/services/sebi-verifier';
import { SebiGenerationResult } from '@/lib/services/sebi-p1-generator';

const PAPER_CODE = 'SEBI_P2_P2' as const;
const TOTAL_Q = SEBI_PAPER_META.SEBI_P2_P2.totalQuestions; // 100 objective IT MCQs (A–E)
const DURATION_MIN = SEBI_PAPER_META.SEBI_P2_P2.durationMinutes; // 180 mins
const LOCK_STALE_MS = 10 * 60 * 1000;

interface ValidatedSebiP2Mcq extends CandidateSebiP1Question {
  id: string;
  fingerprint: string;
  numericSkeleton: string;
  tokens: string[];
  embedding?: number[];
}

function validateRawP2Mcq(
  raw: any,
  subj: SebiSubjectDefinition
): { ok: true; q: CandidateSebiP1Question } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'Invalid JSON object' };
  const text = sanitizeNonCodeMath(String(raw.text || '').trim());
  const rawOpts = sanitizeFiveOptions(raw.options);
  const options = rawOpts ? rawOpts.map((o) => sanitizeNonCodeMath(o)) : null;
  const correctAnswer = String(raw.correctAnswer || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-E]/g, '')
    .slice(0, 1);
  const explanation = sanitizeNonCodeMath(String(raw.explanation || '').trim());
  const diffRaw = String(raw.difficulty || 'medium').toLowerCase();
  const difficulty: 'easy' | 'medium' | 'hard' =
    diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

  if (text.length < 22) return { ok: false, reason: 'Stem too short' };
  if (!options) return { ok: false, reason: 'Must have exactly 5 unique options A–E' };
  if (!['A', 'B', 'C', 'D', 'E'].includes(correctAnswer)) return { ok: false, reason: 'Answer must be A–E' };
  if (explanation.length < 35) return { ok: false, reason: 'Explanation too short' };
  if (hasSebiArtifacts(`${text} ${options.join(' ')} ${explanation}`)) {
    return { ok: false, reason: 'Contains unicode escape or draft phrases' };
  }
  if (hasNonItLeak(text)) return { ok: false, reason: 'Non-IT content detected' };

  return {
    ok: true,
    q: {
      subjectCode: subj.code,
      subjectName: subj.name,
      topic: String(raw.topic || subj.shortName).trim().slice(0, 90),
      difficulty,
      text,
      options,
      correctAnswer,
      explanation,
    },
  };
}

function buildP2McqPrompt(params: {
  subj: SebiSubjectDefinition;
  needed: number;
  batchLabel: string;
  archetypeFocus: string;
  diffCounts: { easy: number; medium: number; hard: number };
  focusTopic: string;
  stageName: string;
  stageNumber: number;
  dayNumber: number;
  weekNumber: number;
  quizDate: string;
  avoidSnippets: string[];
  isReplacement: boolean;
}): string {
  const {
    subj,
    needed,
    batchLabel,
    archetypeFocus,
    diffCounts,
    focusTopic,
    stageName,
    stageNumber,
    dayNumber,
    weekNumber,
    quizDate,
    avoidSnippets,
    isReplacement,
  } = params;

  const avoidBlock =
    avoidSnippets.length > 0
      ? `\nSTRICT NO-REPEAT LIST — DO NOT repeat, paraphrase, or merely swap numbers in ANY of these existing SEBI IT questions:\n${avoidSnippets
          .slice(0, 35)
          .map((t, i) => `${i + 1}. ${t.slice(0, 120)}`)
          .join('\n')}\n`
      : '';

  return `You are a senior SEBI Grade A (IT Officer) examiner setting **Phase II – Paper 2 (Information Technology — Objective MCQ, 2025/2026 pattern)** questions for ${quizDate} [${batchLabel}].

CURRICULUM CONTEXT (March 2027 Preparation Roadmap — NOT random!):
- Week ${weekNumber}, Day ${dayNumber} — Stage ${stageNumber}: "${stageName}"
- Subject: ${subj.name} (${subj.weightPercent}% official weightage)
- Primary focus unit: ${focusTopic}
- Full subject syllabus: ${subj.topics.join(' | ')}
- Primary question archetypes for this batch: **${archetypeFocus}**

CRITICAL SCOPE RULES:
- **ONLY objective 5-option MCQs (A, B, C, D, E)** for IT Paper 2 — NO subjective/descriptive answers, NO coding-editor prompts!
- STRICTLY **NO** Descriptive English, Essay, Precis, General Awareness, Quant, or Reasoning!
- Generate EXACTLY ${needed} ${isReplacement ? 'REPLACEMENT ' : ''}brand-new, analytical, slightly above official SEBI Phase II standard **5-option MCQs**.
- Target difficulty mix: easy=${diffCounts.easy}, medium=${diffCounts.medium}, hard=${diffCounts.hard}.
- Include clean, properly indented Java, C++, or Python code snippets wrapped in triple backticks (e.g. \`\`\`java ... \`\`\`) whenever testing:
  1. Code output prediction / dry run
  2. Debugging & error identification (compile-time vs runtime vs logical bugs)
  3. Logic-flow completion (fill in the missing condition/line ` + '`____`' + `)
  4. Time & space complexity analysis
  5. Data structure operations & state traces
  6. OOP concepts (dynamic dispatch, constructors, slicing, overloading vs overriding, interfaces)
- Every MCQ MUST have **EXACTLY 5 distinct, plausible options** labeled "A. ...", "B. ...", "C. ...", "D. ...", "E. ..." and ONE indisputable answer.
- Write concise **point-wise explanations**:
  "Step 1: [Concept / rule / DS invariant]. Step 2: [Line-by-line dry-run trace or recurrence]. Step 3: [Why option X is right]. Step 4: [Why key distractors fail]."
- **NO RAW LaTeX** ($...$, $$...$$, \\Theta, \\log, \\times, \\frac, \\mathcal)! Write ALL math & Big-O complexity in clean readable Unicode: O(N log N), O(N²), Θ(1), Θ(log N), Ω(n), T(n) = T(n-1) + c, 2ⁿ, ×, ≤, ≥.
- ZERO typos, zero raw \\uXXXX escapes, zero draft thoughts ("wait", "let me check", "hmm").
- Ensure valid JSON string escaping inside code blocks and regexes (escape backslashes as \\\\, e.g. \\\\d, \\\\n, and escape inner double quotes as \\").
${avoidBlock}

Return ONLY a valid JSON array of EXACTLY ${needed} objects (no markdown fences around the JSON array):
[
  {
    "topic": "Specific unit / archetype (e.g. Java Output Prediction)",
    "difficulty": "medium",
    "text": "Complete unambiguous IT question (with triple-backtick code snippet when applicable)...",
    "options": ["A. First", "B. Second", "C. Third", "D. Fourth", "E. Fifth"],
    "correctAnswer": "C",
    "explanation": "Step 1: ... Step 2: ... Step 3: ... Step 4: ..."
  }
]`;
}

/**
 * Generates and atomically publishes a complete, 100%-unique 100-MCQ (5 options A–E, +1.0 / −0.25, 180m)
 * SEBI Grade A Phase II – Paper 2 (IT Objective ONLY) DailyQuiz aligned with the 2025 recruitment pattern
 * & March 2027 preparation roadmap.
 * Official weights: DS 40% (40), ALGO 30% (30), OOP 20% (20), STR 10% (10).
 */
export async function generateSebiP2DailyQuiz(options?: {
  quizDate?: string;
}): Promise<SebiGenerationResult> {
  await ensureExamsAndGateSubjectsSeeded();
  await connectToDatabase();

  const quizDate = options?.quizDate || getTodayDateIST();
  const plan = getSebiCurriculumDay(quizDate, PAPER_CODE);
  const lockOwner = uuidv4();
  const nowIso = new Date().toISOString();
  const deadlineMs = Date.now() + 240_000; // Leave 60s headroom under Vercel 300s limit

  const existing = (await DailyQuiz.findOne({
    examCode: 'SEBI',
    paperCode: PAPER_CODE,
    quizDate,
  }).lean()) as any;

  if (existing?.status === 'PUBLISHED') {
    const cnt = await DailyQuizQuestion.countDocuments({ dailyQuizId: existing.id, examCode: 'SEBI' });
    if (cnt === TOTAL_Q && existing.dayType === 'P2_IT_MCQ') {
      return { success: true, paperCode: PAPER_CODE, quizId: existing.id, quizDate, status: 'PUBLISHED', totalQuestions: cnt };
    }
  }

  if (existing?.status === 'GENERATING' && existing.lockedAt) {
    if (Date.now() - new Date(existing.lockedAt).getTime() < LOCK_STALE_MS) {
      return {
        success: false,
        paperCode: PAPER_CODE,
        quizId: existing.id,
        quizDate,
        status: 'GENERATING',
        failureReason: 'SEBI Phase II Paper 2 generation already in progress.',
      };
    }
  }

  const quizId = existing?.id || uuidv4();

  // Resume support: load any unpublished 2-pass-verified checkpoint rows saved for THIS quizId
  const canResume = existing?.status !== 'PUBLISHED' && (!existing?.dayType || existing.dayType === 'P2_IT_MCQ');
  const checkpointedDocs = canResume
    ? ((await Question.find({
        examCode: 'SEBI',
        paperCode: PAPER_CODE,
        publishedInQuizId: quizId,
        isPublished: false,
        'metadata.pass1Verified': true,
        'metadata.pass2Verified': true,
      })
        .select('id subjectCode difficulty metadata')
        .lean()) as any[])
    : [];

  await DailyQuiz.findOneAndUpdate(
    { examCode: 'SEBI', paperCode: PAPER_CODE, quizDate },
    {
      $set: {
        id: quizId,
        examCode: 'SEBI',
        paperCode: PAPER_CODE,
        quizDate,
        title: `SEBI Grade A – IT | Phase II Paper 2 (${quizDate})`,
        description: SEBI_PAPER_META.SEBI_P2_P2.description,
        totalQuestions: TOTAL_Q,
        durationMinutes: DURATION_MIN,
        dayType: 'P2_IT_MCQ',
        curriculumMeta: {
          stage: plan.stage,
          stageName: plan.stageName,
          weekNumber: plan.weekNumber,
          dayNumber: plan.dayNumber,
          focusSummary: plan.focusSummary,
        },
        status: 'GENERATING',
        failureReason: null,
        progressValidated: checkpointedDocs.length,
        progressTarget: TOTAL_Q,
        lockOwner,
        lockedAt: nowIso,
      },
      $setOnInsert: { createdAt: nowIso },
    },
    { upsert: true, returnDocument: 'after' }
  );

  try {
    // Dedup across ALL historical SEBI questions (Phase I + Phase II) so ZERO question ever repeats!
    const histDocs = (await Question.find(
      { examCode: 'SEBI' },
      { id: 1, subjectCode: 1, fingerprint: 1, numericSkeleton: 1, tokens: 1, text: 1, embedding: 1 }
    ).lean()) as any[];

    const referenceRecords: DedupReferenceRecord[] = histDocs.map((d) => ({
      id: d.id,
      fingerprint: d.fingerprint,
      numericSkeleton: d.numericSkeleton || buildNumericSkeleton(d.text),
      tokens: Array.isArray(d.tokens) && d.tokens.length > 0 ? d.tokens : extractSemanticTokens(d.text),
      text: d.text,
      embedding: Array.isArray(d.embedding) && d.embedding.length > 0 ? d.embedding : undefined,
    }));

    const avoidBySubj = new Map<string, string[]>();
    for (const d of histDocs) {
      const list = avoidBySubj.get(d.subjectCode) || [];
      if (list.length < 40) list.push(d.text);
      avoidBySubj.set(d.subjectCode, list);
    }

    // 10 batches of 10 Qs = EXACTLY 100 MCQs (DS: 4×10, ALGO: 3×10, OOP: 2×10, STR: 1×10)
    const ARCHETYPE_BY_BATCH: Record<string, string[]> = {
      DS: [
        'Arrays, prefix sums, matrices, indexing & JSON object DSA MCQs',
        'Linked list pointer tracing, stack & queue dry-run operations',
        'Binary tree, BST/AVL rotations, heapify & hashing operations',
        'DSA debugging, error identification & logic-flow completion',
      ],
      ALGO: [
        'Time & space complexity analysis, recurrences & Master theorem',
        'Sorting/searching dry runs, greedy & divide-and-conquer output prediction',
        'DP table trace, backtracking, graph traversal & logic-flow completion',
      ],
      OOP: [
        'Java code output prediction, polymorphism, dynamic dispatch & interfaces',
        'C++ code output prediction, constructors/destructors, debugging & error ID',
      ],
      STR: [
        'String operations, substring/immutability output, regex matching & KMP/LPS MCQs',
      ],
    };

    const dailyCounts = getSebiP2DailyCounts();
    const batches: { subj: SebiSubjectDefinition; count: number; label: string; topic: string; archetype: string }[] = [];

    for (const dc of dailyCounts) {
      const subj = SEBI_P2_SUBJECTS.find((s) => s.code === dc.code)!;
      const chunkCount = Math.ceil(dc.count / 10);
      const archetypes = ARCHETYPE_BY_BATCH[dc.code] || ['Objective IT MCQs'];
      let remaining = dc.count;
      for (let i = 0; i < chunkCount; i++) {
        const take = Math.min(10, remaining);
        remaining -= take;
        batches.push({
          subj,
          count: take,
          label: `${dc.code}-${i + 1}`,
          topic: subj.topics[(plan.dayNumber - 1 + i) % subj.topics.length],
          archetype: archetypes[i % archetypes.length],
        });
      }
    }

    const batchLabelSet = new Set(batches.map((b) => b.label));
    const checkpointByBatch = new Map<string, any[]>();
    for (const d of checkpointedDocs) {
      const k = d.metadata?.syllabusUnit || '';
      if (!batchLabelSet.has(k)) continue;
      const arr = checkpointByBatch.get(k) || [];
      arr.push(d);
      checkpointByBatch.set(k, arr);
    }

    let totalDup = 0;
    let totalInv = 0;
    let totalRep = 0;
    let totalFixes = 0;
    let anyEmb = false;
    const providers = new Set<string>();
    let progress = checkpointedDocs.filter((d) => batchLabelSet.has(d.metadata?.syllabusUnit || '')).length;
    let progressChain = Promise.resolve();

    const bumpProgress = (delta: number) => {
      progress += delta;
      const snap = progress;
      progressChain = progressChain.then(async () => {
        await DailyQuiz.updateOne({ id: quizId, lockOwner }, { $set: { progressValidated: snap } }).catch(() => {});
      });
    };

    const persistBatch = async (item: (typeof batches)[number], docs: ValidatedSebiP2Mcq[]) => {
      const savedAt = new Date().toISOString();
      const dbDocs = docs.map((q) => ({
        id: q.id,
        examCode: 'SEBI',
        paperCode: PAPER_CODE,
        subjectCode: q.subjectCode,
        subjectName: q.subjectName,
        topic: q.topic,
        questionType: 'MCQ',
        difficulty: q.difficulty,
        text: q.text,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        fingerprint: q.fingerprint,
        numericSkeleton: q.numericSkeleton,
        tokens: q.tokens,
        embedding: q.embedding || [],
        source: 'ai-daily',
        generatedDate: quizDate,
        isPublished: false, // Checkpointed until exact 100/100 verified!
        publishedInQuizId: quizId,
        curriculumMeta: {
          stage: plan.stage,
          weekNumber: plan.weekNumber,
          dayNumber: plan.dayNumber,
          unit: plan.focusTopicBySubject[q.subjectCode] || q.topic,
        },
        metadata: {
          treMusicRelevant: false,
          syllabusUnit: item.label, // Tracks DS-1..STR-1 for zero-loss checkpoint resume
          provider: q.provider || 'gemini',
          model: q.model || 'gemini-2.5-flash',
          marks: 1,
          pass1Verified: true,
          pass2Verified: true,
          verifiedAt: savedAt,
          verificationNotes: q.verificationNotes || 'Pass 1 blind-solve matched (5-opt); Pass 2 clean',
        },
        createdAt: savedAt,
      }));
      await Question.insertMany(dbDocs, { ordered: false }).catch((err: any) => {
        if (err?.code !== 11000 && !Array.isArray(err?.writeErrors)) throw err;
      });
    };

    const runBatch = async (item: (typeof batches)[number], neededTotal: number) => {
      const accepted: ValidatedSebiP2Mcq[] = [];
      let attempts = 0;
      const MAX_ATTEMPTS = 8;
      const histAvoid = [...(avoidBySubj.get(item.subj.code) || [])];

      while (accepted.length < neededTotal && attempts < MAX_ATTEMPTS) {
        if (Date.now() > deadlineMs) {
          console.warn(`[SEBI-P2-MCQ][${item.label}] Pausing at deadline (${accepted.length}/${neededTotal}).`);
          break;
        }
        attempts++;
        const needed = neededTotal - accepted.length;
        const prompt = buildP2McqPrompt({
          subj: item.subj,
          needed: Math.min(needed + (attempts > 1 ? 3 : 2), 12),
          batchLabel: item.label,
          archetypeFocus: item.archetype,
          diffCounts: plan.difficultyCounts(needed),
          focusTopic: item.topic,
          stageName: plan.stageName,
          stageNumber: plan.stage,
          dayNumber: plan.dayNumber,
          weekNumber: plan.weekNumber,
          quizDate,
          avoidSnippets: [...accepted.map((a) => a.text), ...histAvoid.slice(0, 25)],
          isReplacement: attempts > 1,
        });

        let rawText = '';
        let model = '';
        try {
          const resp = await callGeminiSebi(prompt, attempts > 1 ? 0.68 : 0.55, 16384, 75000);
          rawText = resp.text;
          model = resp.model;
        } catch (e: any) {
          console.warn(`[SEBI-P2-MCQ][${item.label}] attempt ${attempts} error:`, e?.message || e);
          await new Promise((r) => setTimeout(r, 1500 + attempts * 800));
          continue;
        }
        providers.add(`gemini:${model}`);

        let parsed: any[] = [];
        try {
          const p = safeJsonParse<any>(rawText);
          parsed = Array.isArray(p) ? p : [];
        } catch (parseErr: any) {
          console.warn(`[SEBI-P2-MCQ][${item.label}] parse error:`, parseErr?.message);
          totalInv += needed;
          continue;
        }

        const valids: CandidateSebiP1Question[] = [];
        for (const r of parsed) {
          const v = validateRawP2Mcq(r, item.subj);
          if (!v.ok) {
            totalInv++;
            continue;
          }
          valids.push({ ...v.q, provider: 'gemini', model });
        }
        if (valids.length === 0) continue;

        const vectors = await generateEmbeddingsBatch(valids.map((q) => `${q.subjectName}: ${q.text}`));
        if (vectors && vectors.length === valids.length) anyEmb = true;

        const dedupPassed: { cand: CandidateSebiP1Question; fp: string; skel: string; tokens: string[]; embedding?: number[] }[] = [];
        for (let i = 0; i < valids.length; i++) {
          const cand = valids[i];
          const fp = normalizeQuestionFingerprint(cand.text);
          const skel = buildNumericSkeleton(cand.text);
          const tokens = extractSemanticTokens(cand.text);
          const embedding = vectors?.[i];

          const dup = checkQuestionDuplicate({ fingerprint: fp, numericSkeleton: skel, tokens, embedding }, referenceRecords);
          if (dup.isDuplicate) {
            totalDup++;
            histAvoid.unshift(cand.text);
            continue;
          }
          dedupPassed.push({ cand, fp, skel, tokens, embedding });
        }
        if (dedupPassed.length === 0) continue;

        const verified = await verifySebiP1TwoPass(dedupPassed.map((d) => d.cand));
        totalInv += verified.rejected.length;
        totalFixes += verified.fixesApplied;

        const newlyAccepted: ValidatedSebiP2Mcq[] = [];
        for (const q of verified.approved) {
          if (accepted.length >= neededTotal) break;
          if (!q.pass1Verified || !q.pass2Verified) {
            totalInv++;
            continue;
          }
          const fp = normalizeQuestionFingerprint(q.text);
          const orig = dedupPassed.find((d) => d.fp === fp) || dedupPassed[0];
          const skel = orig?.skel || buildNumericSkeleton(q.text);
          const tokens = orig?.tokens || extractSemanticTokens(q.text);
          const emb = orig?.embedding;

          const recheck = checkQuestionDuplicate({ fingerprint: fp, numericSkeleton: skel, tokens, embedding: emb }, referenceRecords);
          if (recheck.isDuplicate) {
            totalDup++;
            continue;
          }

          const id = uuidv4();
          const finalDoc: ValidatedSebiP2Mcq = { ...q, id, fingerprint: fp, numericSkeleton: skel, tokens, embedding: emb };
          accepted.push(finalDoc);
          newlyAccepted.push(finalDoc);
          referenceRecords.push({ id, fingerprint: fp, numericSkeleton: skel, tokens, text: q.text, embedding: emb });
          if (attempts > 1) totalRep++;
          bumpProgress(1);
        }

        if (newlyAccepted.length > 0) {
          await persistBatch(item, newlyAccepted);
        }
      }

      if (accepted.length < neededTotal) {
        throw new Error(`${item.label}: generated ${accepted.length}/${neededTotal} remaining`);
      }
      return accepted;
    };

    const CONCURRENCY = 6;
    let cursor = 0;
    const errors: string[] = [];

    const worker = async () => {
      while (cursor < batches.length) {
        const b = batches[cursor++];
        const have = (checkpointByBatch.get(b.label) || []).length;
        const needed = Math.max(0, b.count - have);
        if (needed === 0) continue;
        if (Date.now() > deadlineMs) {
          errors.push(`${b.label}: ${have}/${b.count} (paused at safety buffer)`);
          continue;
        }
        try {
          await runBatch(b, needed);
        } catch (err: any) {
          errors.push(err?.message || String(err));
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    await progressChain;

    // Reload authoritative checkpointed verified rows directly from DB before publishing
    const verifiedDbDocs = (await Question.find({
      examCode: 'SEBI',
      paperCode: PAPER_CODE,
      publishedInQuizId: quizId,
      isPublished: false,
      'metadata.pass1Verified': true,
      'metadata.pass2Verified': true,
    })
      .select('id subjectCode difficulty metadata')
      .lean()) as any[];

    const byBatch = new Map<string, any[]>();
    for (const d of verifiedDbDocs) {
      const k = d.metadata?.syllabusUnit || '';
      if (!batchLabelSet.has(k)) continue;
      const arr = byBatch.get(k) || [];
      arr.push(d);
      byBatch.set(k, arr);
    }

    const chosen: any[] = [];
    const missing: string[] = [];
    for (const b of batches) {
      const bucket = byBatch.get(b.label) || [];
      if (bucket.length < b.count) {
        missing.push(`${b.label} (${bucket.length}/${b.count})`);
      } else {
        chosen.push(...bucket.slice(0, b.count));
      }
    }

    if (chosen.length !== TOTAL_Q || missing.length > 0) {
      const savedCount = batches.reduce((acc, b) => acc + Math.min((byBatch.get(b.label) || []).length, b.count), 0);
      const reason = `Checkpointed ${savedCount}/${TOTAL_Q} SEBI Phase II IT MCQs — resume retries remaining units only. Missing: ${missing.join(', ') || errors.join('; ')}`;
      await DailyQuiz.updateOne(
        { id: quizId },
        { $set: { status: 'FAILED', progressValidated: savedCount, failureReason: reason, lockedAt: null, lockOwner: null } }
      );
      return { success: false, paperCode: PAPER_CODE, quizId, quizDate, status: 'FAILED', failureReason: reason };
    }

    // Shuffle cleanly
    const shuffled = [...chosen];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const bySubject: Record<string, number> = {};
    const byDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
    for (const q of shuffled) {
      bySubject[q.subjectCode] = (bySubject[q.subjectCode] || 0) + 1;
      byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    }

    const publishedAt = new Date().toISOString();
    const chosenIds = shuffled.map((q) => q.id);

    const linkDocs = shuffled.map((q, idx) => ({
      id: uuidv4(),
      dailyQuizId: quizId,
      examCode: 'SEBI',
      questionId: q.id,
      order: idx + 1,
    }));

    const statsPayload = {
      bySubject,
      byDifficulty,
      byType: { MCQ: TOTAL_Q },
      duplicatesRejected: totalDup,
      invalidRejected: totalInv,
      replacementsGenerated: totalRep,
      embeddingDedupActive: anyEmb,
      twoPassVerifiedCount: TOTAL_Q,
      pass2FixesApplied: totalFixes,
      provider: Array.from(providers).join(', ') || 'gemini',
    };

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (existing?.id) {
          await DailyQuizQuestion.deleteMany({ dailyQuizId: quizId, examCode: 'SEBI' }, { session });
        }
        await Question.updateMany(
          { examCode: 'SEBI', paperCode: PAPER_CODE, id: { $in: chosenIds } },
          { $set: { isPublished: true, generatedDate: quizDate, publishedInQuizId: quizId } },
          { session }
        );
        await DailyQuizQuestion.insertMany(linkDocs, { session });
        await DailyQuiz.updateOne(
          { id: quizId },
          {
            $set: {
              status: 'PUBLISHED',
              failureReason: null,
              progressValidated: TOTAL_Q,
              generatedAt: publishedAt,
              publishedAt,
              generationStats: statsPayload,
              lockedAt: null,
              lockOwner: null,
            },
          },
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    return { success: true, paperCode: PAPER_CODE, quizId, quizDate, status: 'PUBLISHED', totalQuestions: TOTAL_Q };
  } catch (err: any) {
    const reason = err?.message || 'Unexpected error during SEBI Phase II IT MCQ generation';
    console.error('[SEBI-P2-MCQ] Fatal error:', err);
    await DailyQuiz.updateOne(
      { id: quizId },
      { $set: { status: 'FAILED', failureReason: reason, lockedAt: null, lockOwner: null } }
    ).catch(() => {});
    return { success: false, paperCode: PAPER_CODE, quizId, quizDate, status: 'FAILED', failureReason: reason };
  }
}
