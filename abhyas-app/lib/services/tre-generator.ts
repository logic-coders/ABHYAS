import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import {
  TRE_SUBJECTS,
  TRE_SUBJECT_BY_CODE,
  TRE_GS_DAILY_QUESTIONS,
  TRE_MUSIC_DAILY_QUESTIONS,
  TRE_TOTAL_DAILY_QUESTIONS,
  TRE_DAILY_DURATION_MINUTES,
  TreDayType,
  getTreDayMode,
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
import { CandidateTreQuestion, verifyTreQuestionsTwoPass } from '@/lib/services/tre-verifier';
import {
  getTreGsCurriculumDay,
  getTreMusicCurriculumDay,
  TreMusicCurriculumDayPlan,
  TreGsUnitBatchPlan,
} from '@/lib/services/tre-curriculum';
import { TreMusicCategory } from '@/lib/data/tre-music-syllabus';

const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];
const genCooldownUntil = new Map<string, number>();
const LOCK_STALE_MS = 10 * 60 * 1000;

interface ValidatedTreQuestion extends CandidateTreQuestion {
  id: string;
  fingerprint: string;
  numericSkeleton: string;
  tokens: string[];
  embedding?: number[];
}

interface TreBatchPlan {
  label: string;
  section: 'GS' | 'MUSIC' | 'LEGACY_GENERAL';
  subjectCode: string;
  subjectName: string;
  syllabusUnit: string;
  focusTopic: string;
  secondaryHotspot?: string;
  categoryFocus?: TreMusicCategory[];
  stageNumber?: number;
  stageName?: string;
  weekNumber?: number;
  dayNumber?: number;
  academicRefs?: string[];
  count: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  advancedCount: number;
}

function buildTrePlans(
  dayType: TreDayType,
  musicCurriculum: TreMusicCurriculumDayPlan | null,
  gsPlans: TreGsUnitBatchPlan[] | null
): TreBatchPlan[] {
  const musicSubj = TRE_SUBJECT_BY_CODE.MUSIC;

  const musicBatchPlans: TreBatchPlan[] = musicCurriculum
    ? musicCurriculum.unitPlans.map((up) => ({
        label: up.unit.code,
        section: 'MUSIC' as const,
        subjectCode: musicSubj.code,
        subjectName: musicSubj.name,
        syllabusUnit: up.unit.code,
        focusTopic: `${up.unit.name} (${up.unit.nameHi}) — PRIMARY ROTATION: ${up.subtopicFocus}`,
        secondaryHotspot: up.secondaryHotspot,
        categoryFocus: up.categoryFocus,
        stageNumber: musicCurriculum.stage,
        stageName: musicCurriculum.stageName,
        weekNumber: musicCurriculum.weekNumber,
        dayNumber: musicCurriculum.dayNumber,
        academicRefs: up.unit.academicReferences,
        count: up.count,
        easyCount: up.difficultyCounts.easy,
        mediumCount: up.difficultyCounts.medium,
        hardCount: up.difficultyCounts.hard,
        advancedCount: up.difficultyCounts.advanced,
      }))
    : [];

  if (dayType === 'FULL_MERIT' && gsPlans && musicBatchPlans.length > 0) {
    const gsBatchPlans: TreBatchPlan[] = gsPlans.map((gp) => ({
      label: gp.unit.code,
      section: 'GS' as const,
      subjectCode: gp.unit.subjectCode,
      subjectName: gp.unit.subjectName,
      syllabusUnit: gp.unit.code,
      focusTopic: `${gp.unit.name} (${gp.unit.nameHi}) — PRIMARY ROTATION: ${gp.subtopicFocus}`,
      secondaryHotspot: gp.secondaryHotspot,
      stageNumber: musicCurriculum?.stage,
      stageName: musicCurriculum?.stageName,
      weekNumber: musicCurriculum?.weekNumber,
      dayNumber: musicCurriculum?.dayNumber,
      academicRefs: gp.unit.academicReferences,
      count: gp.count,
      easyCount: gp.difficultyCounts.easy,
      mediumCount: gp.difficultyCounts.medium,
      hardCount: gp.difficultyCounts.hard,
      advancedCount: gp.difficultyCounts.advanced,
    }));
    return [...gsBatchPlans, ...musicBatchPlans]; // 7 GS (40) + 10 Music (80) = 120
  }

  if (dayType === 'MUSIC' && musicBatchPlans.length > 0) {
    return musicBatchPlans; // 80 Music
  }

  // Legacy GENERAL alternate day override: 80 Qs
  return TRE_SUBJECTS.filter((s) => s.generalDayCount > 0).map((s) => {
    const c = s.generalDayCount;
    const easyCount = Math.max(2, Math.floor(c * 0.25));
    const hardCount = Math.max(2, Math.floor(c * 0.25));
    const mediumCount = c - easyCount - hardCount;
    return {
      label: s.code,
      section: 'LEGACY_GENERAL' as const,
      subjectCode: s.code,
      subjectName: s.name,
      syllabusUnit: s.code,
      focusTopic: s.topics.join('; '),
      count: c,
      easyCount,
      mediumCount,
      hardCount,
      advancedCount: 0,
    };
  });
}

async function callGeminiTre(prompt: string, timeoutMs = 55000): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');

  let lastError: Error | null = null;
  const now = Date.now();
  const ordered = [
    ...GEMINI_MODELS.filter((m) => (genCooldownUntil.get(m) || 0) <= now),
    ...GEMINI_MODELS.filter((m) => (genCooldownUntil.get(m) || 0) > now),
  ];

  for (const model of ordered) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            cache: 'no-store',
            signal: AbortSignal.timeout(timeoutMs),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.65,
                maxOutputTokens: 16384,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (res.status === 429) {
          genCooldownUntil.set(model, Date.now() + 60_000);
          lastError = new Error(`${model} HTTP 429`);
          break;
        }
        if (res.status === 503) {
          lastError = new Error(`${model} HTTP 503`);
          if (attempt === 1) {
            await new Promise((r) => setTimeout(r, 1200 + Math.floor(Math.random() * 600)));
            continue;
          }
          break;
        }
        if (!res.ok) {
          const errText = await res.text();
          lastError = new Error(`${model} HTTP ${res.status}: ${errText.slice(0, 180)}`);
          break;
        }
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error(`${model} returned empty content`);
        return { text: text.trim(), model };
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
          lastError = new Error(`${model} timeout after ${timeoutMs}ms`);
          break;
        }
        if (attempt === 1) await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  throw lastError || new Error('All Gemini models failed for TRE generation');
}

function normalizeOptions(raw: any): string[] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const cleaned = raw.map((opt, idx) => {
    const s = String(opt || '').trim().replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
    if (!s) return '';
    return `${String.fromCharCode(65 + idx)}. ${s}`;
  });
  if (cleaned.some((o) => o.length < 3)) return null;
  const uniqueBodies = new Set(cleaned.map((o) => o.slice(3).toLowerCase().trim()));
  if (uniqueBodies.size < 4) return null;
  return cleaned;
}

const THINKING_OUT_LOUD_RE = /\b(wait,|let's re-evaluate|hmm|actually wait|let me check|let's double check)\b/i;
// Strict anti-Reasoning guard: Part A Mathematics must contain PURE Math only — NEVER Reasoning!
const REASONING_LEAK_RE = /\b(coding-decoding|blood relations?|direction sense|syllogism|mirror image|water image|alphabet series|letter series|seating arrangement|coded as|certain code|coding language|pointing to a photograph|statements:\s*all|statements:\s*some)\b/i;

function validateTreCandidate(raw: any, plan: TreBatchPlan): { ok: boolean; question?: CandidateTreQuestion; reason?: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'Invalid object' };
  const text = sanitizeNonCodeMath(String(raw.text || raw.questionEn || '').trim());
  const textHi = sanitizeNonCodeMath(String(raw.textHi || raw.questionHi || '').trim());
  const rawOpts = normalizeOptions(raw.options || raw.optionsEn);
  const options = rawOpts ? rawOpts.map((o) => sanitizeNonCodeMath(o)) : null;
  const rawOptsHi = normalizeOptions(raw.optionsHi);
  const optionsHi = rawOptsHi ? rawOptsHi.map((o) => sanitizeNonCodeMath(o)) : null;
  const correctAnswer = String(raw.correctAnswer || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
  const explanation = sanitizeNonCodeMath(String(raw.explanation || '').trim());
  const explanationHi = sanitizeNonCodeMath(String(raw.explanationHi || '').trim());
  const diffRaw = String(raw.difficulty || 'medium').toLowerCase();
  const difficulty: 'easy' | 'medium' | 'hard' | 'advanced' =
    diffRaw === 'easy' || diffRaw === 'hard' || diffRaw === 'advanced' ? diffRaw : 'medium';
  const catRaw = String(raw.category || 'conceptual').toLowerCase();
  const questionCategory: TreMusicCategory =
    catRaw === 'historical' || catRaw === 'technical' || catRaw === 'analytical' || catRaw === 'application'
      ? catRaw
      : 'conceptual';

  if (text.length < 12) return { ok: false, reason: 'English stem too short' };
  if (textHi.length < 8) return { ok: false, reason: 'Hindi stem missing/too short' };
  if (!options) return { ok: false, reason: 'English options invalid or duplicated' };
  if (!optionsHi) return { ok: false, reason: 'Hindi options invalid or duplicated' };
  if (!['A', 'B', 'C', 'D'].includes(correctAnswer)) return { ok: false, reason: 'Invalid correctAnswer' };
  if (explanation.length < 25 || explanationHi.length < 15) return { ok: false, reason: 'Explanation missing/too short' };
  if (/\\u[0-9a-fA-F]{4}/.test(text + textHi + explanation + explanationHi)) {
    return { ok: false, reason: 'Contains literal unicode escape' };
  }
  if (THINKING_OUT_LOUD_RE.test(explanation + explanationHi)) {
    return { ok: false, reason: 'Explanation contains draft thinking phrases' };
  }
  // Reject basic 'easy' filler when Medium-to-Hard quota is enforced
  if (plan.easyCount === 0 && difficulty === 'easy') {
    return { ok: false, reason: 'Easy question rejected — Medium-to-Hard standard enforced' };
  }
  // Reject Reasoning questions inside pure Mathematics batch (Part A mandatory rule)
  if (plan.syllabusUnit === 'GS_MATH' && REASONING_LEAK_RE.test(`${raw.topic || ''} ${text} ${explanation}`)) {
    return { ok: false, reason: 'Reasoning question rejected inside pure Mathematics batch' };
  }

  return {
    ok: true,
    question: {
      subjectCode: plan.subjectCode,
      subjectName: plan.subjectName,
      syllabusUnit: plan.syllabusUnit,
      questionCategory,
      academicBasis: String(raw.academicBasis || (plan.academicRefs?.[0] ?? '')).trim().slice(0, 140),
      topic: String(raw.topic || plan.label).trim().slice(0, 80),
      difficulty,
      text,
      options,
      textHi,
      optionsHi,
      correctAnswer,
      explanation,
      explanationHi,
    },
  };
}

function buildTrePrompt(params: {
  plan: TreBatchPlan;
  needed: number;
  quizDate: string;
  avoidSnippets: string[];
  isReplacement: boolean;
}): string {
  const { plan, needed, quizDate, avoidSnippets, isReplacement } = params;
  const avoidBlock =
    avoidSnippets.length > 0
      ? `\nSTRICT NO-REPEAT LIST — DO NOT repeat, paraphrase, or ask about the same fact in ANY of these existing questions:\n${avoidSnippets
          .slice(0, 35)
          .map((t, i) => `${i + 1}. ${t.slice(0, 120)}`)
          .join('\n')}\n`
      : '';

  const langRule =
    plan.subjectCode === 'ENG'
      ? `For English subject: keep "text" and "options" in natural English. Provide helpful Hindi translation/meaning in "textHi", "optionsHi" (or concise bilingual phrasing), and clear Hindi explanation in "explanationHi".`
      : plan.subjectCode === 'HIN'
      ? `For Hindi subject: write authentic Devanagari Hindi questions/options in "textHi" and "optionsHi", put a clear transliteration/English meaning in "text" and "options", and write clear point-wise explanations in both "explanation" (English) and "explanationHi" (Hindi).`
      : `BOTH English ("text", "options", "explanation") AND authentic Devanagari Hindi ("textHi", "optionsHi", "explanationHi") MUST be complete, accurate, typo-free translations matching the exact same 4 options A–D in the exact same order!`;

  const musicExtraBlock =
    plan.section === 'MUSIC'
      ? `- Section: Part B — Music (संगीत, 80 Questions)
- Preparation Stage: Stage ${plan.stageNumber} (${plan.stageName}) — Week ${plan.weekNumber}, Day ${plan.dayNumber}
- Historical Hotspot Reinforcement: ${plan.secondaryHotspot}
- Question Category Mix (avoid only one-line trivia!): ${plan.categoryFocus?.join(', ')}
- Academic Reference Standard: ${plan.academicRefs?.join('; ')}
- SUBJECT RULE (Music): Keep exact classical music terminology (raga, thaat, vadi/samvadi, tala, matra, shruti, gharana, grantha), but frame questions in SIMPLE, CLEAR English and explain technical terms simply inside the explanation.`
      : plan.section === 'GS'
      ? `- Section: Part A — GK, GS, Mathematics & Current Affairs (40 Questions)
- Preparation Stage: Stage ${plan.stageNumber} (${plan.stageName}) — Week ${plan.weekNumber}, Day ${plan.dayNumber}
- Historical Hotspot Reinforcement: ${plan.secondaryHotspot}
- Academic Anchor: ${plan.academicRefs?.join('; ') || 'Bihar SCERT & NCERT Class 6–10'}
- SUBJECT RULE: ${
          plan.syllabusUnit === 'GS_MATH'
            ? 'PURE MATHEMATICS ONLY! Generate real numerical/algebra/geometry/mensuration/percentage/ratio/profit-loss/SI-CI/time-work/TSD/data-interpretation problems. STRICTLY ZERO Reasoning (NO coding-decoding, NO blood relations, NO direction sense, NO syllogism, NO letter series!). Double-check EVERY calculation TWICE and show clear step-by-step arithmetic in the explanation.'
            : plan.syllabusUnit === 'GS_HISTORY'
            ? 'Ask factual & conceptual questions covering Ancient, Medieval, Modern Indian History, INM, and Bihar History using straightforward, easy-to-read language.'
            : plan.syllabusUnit === 'GS_GEOGRAPHY'
            ? 'Cover Physical, Indian, World, Rivers/Mountains/Climate, Agriculture/Resources, and Bihar Geography. Keep geographical terms accurate and explanations simple.'
            : plan.syllabusUnit === 'GS_SCIENCE'
            ? 'Cover Physics, Chemistry, Biology, Scientific Discoveries, and Everyday Science. Use clear everyday language without losing scientific accuracy.'
            : 'Cover National/International/Bihar Current Affairs, Govt Schemes, Awards, Sports, Appointments, Science & Tech, and Reports/Indices with clear context & exact dates. ONLY use verified, well-documented facts — NEVER invent or guess uncertain/unverified events!'
        }`
      : '';

  return `You are a senior BPSC TRE & STET paper setter creating official-standard ORIGINAL MODELLED bilingual exam questions (never claimed as verbatim PYQs) for date ${quizDate}.

Generate EXACTLY ${needed} ${isReplacement ? 'REPLACEMENT ' : ''}brand-new, factual, typo-free Multiple Choice Questions (4 options A, B, C, D) from:
- Subject: "${plan.subjectName}"
- Focus area: ${plan.focusTopic}
- MANDATORY Difficulty Mix (NO "easy" basic filler!): medium=${plan.mediumCount} (Medium 40%), hard=${plan.hardCount} (Moderate-to-Difficult 35%), advanced=${plan.advancedCount} (Hard 25%) — label difficulty strictly as "medium", "hard", or "advanced".
${musicExtraBlock}

MANDATORY SIMPLE LANGUAGE & QUALITY RULES:
1. ${langRule}
2. SIMPLE, CLEAR ENGLISH (CRITICAL):
   - Use short, direct, meaningful sentences.
   - Avoid unnecessarily hard vocabulary, ornate phrasing, or complex grammar.
   - Medium-to-Hard difficulty MUST come from the CONCEPT or CALCULATION being tested — NEVER from difficult English!
   - All 4 options A–D must be short, clear, easy to understand, and unambiguous.
3. NO RAW LaTeX ($...$, \\times, \\frac, \\Theta, \\log)! Write plain readable Unicode: ×, ÷, ², ³, √, π, ≤, ≥, %, →.
4. ZERO typing errors, spelling mistakes, literal \\uXXXX escapes, or duplicate options.
5. For Mathematics questions, verify every arithmetic calculation TWICE and keep numbers clean and realistic.
6. For Music questions, double-check raga thaats, vadi/samvadi, tala matras/vibhags/tali/khali, 10 prans, grantha authors/chapters, gharanas, and Carnatic comparisons against standard academic treatises.
7. Write simple, point-wise explanations (do NOT repeat the question unnecessarily):
   - "explanation": "Step 1: [Why correct / simple core concept or formula]. Step 2: [Step-by-step calculation or relevant example]. Step 3: [Why confusing alternatives are wrong]."
   - "explanationHi": "चरण 1: [सरल मुख्य अवधारणा/सूत्र]। चरण 2: [क्रमशः गणना या उदाहरण]। चरण 3: [अन्य विकल्प क्यों गलत हैं]।"
8. Include "category" ("conceptual" | "historical" | "technical" | "analytical" | "application") and "academicBasis" (short treatise/textbook/source ref).
9. NEVER include draft monologue ("wait", "let me check", "hmm").
${avoidBlock}

Return ONLY a valid JSON array of EXACTLY ${needed} objects (no markdown fences):
[
  {
    "topic": "Specific topic",
    "difficulty": "medium",
    "category": "analytical",
    "academicBasis": "NCERT / Sangeet Ratnakara / PIB",
    "text": "Short, clear question in simple English...",
    "options": ["A. First", "B. Second", "C. Third", "D. Fourth"],
    "textHi": "सरल हिन्दी में पूर्ण प्रश्न...",
    "optionsHi": ["A. पहला", "B. दूसरा", "C. तीसरा", "D. चौथा"],
    "correctAnswer": "A",
    "explanation": "Step 1: ... Step 2: ... Step 3: ...",
    "explanationHi": "चरण 1: ... चरण 2: ... चरण 3: ..."
  }
]`;
}

async function generateTreBatch(params: {
  plan: TreBatchPlan;
  neededOverride?: number;
  quizDate: string;
  referenceRecords: DedupReferenceRecord[];
  globalAvoidTexts: string[];
  deadlineMs: number;
  onProgress?: (delta: number) => void;
  onPersistBatch?: (docs: ValidatedTreQuestion[]) => Promise<void>;
}): Promise<{
  accepted: ValidatedTreQuestion[];
  duplicatesRejected: number;
  invalidRejected: number;
  replacementsGenerated: number;
  pass2FixesApplied: number;
  embeddingDedupActive: boolean;
  providersUsed: Set<string>;
}> {
  const { plan, quizDate, referenceRecords, globalAvoidTexts, deadlineMs } = params;
  const targetCount = params.neededOverride ?? plan.count;
  const accepted: ValidatedTreQuestion[] = [];
  let duplicatesRejected = 0;
  let invalidRejected = 0;
  let replacementsGenerated = 0;
  let pass2FixesApplied = 0;
  let embeddingDedupActive = false;
  const providersUsed = new Set<string>();

  if (targetCount <= 0) {
    return {
      accepted,
      duplicatesRejected,
      invalidRejected,
      replacementsGenerated,
      pass2FixesApplied,
      embeddingDedupActive,
      providersUsed,
    };
  }

  let attempts = 0;
  const MAX_ATTEMPTS = 6;

  while (accepted.length < targetCount && attempts < MAX_ATTEMPTS) {
    if (Date.now() > deadlineMs) {
      console.warn(`[TRE-Gen][${plan.label}] Stopping early at runtime deadline (${accepted.length}/${targetCount}).`);
      break;
    }
    attempts++;
    const needed = targetCount - accepted.length;
    if (needed <= 0) break;

    const avoidList = [
      ...accepted.map((a) => a.text),
      ...globalAvoidTexts.slice(0, 25),
    ];

    const prompt = buildTrePrompt({
      plan,
      needed: Math.min(needed + (attempts === 1 ? 2 : 3), 16),
      quizDate,
      avoidSnippets: avoidList,
      isReplacement: attempts > 1,
    });

    let rawText = '';
    let model = '';
    try {
      const resp = await callGeminiTre(prompt);
      rawText = resp.text;
      model = resp.model;
    } catch (e: any) {
      console.warn(`[TRE-Gen][${plan.label}] attempt ${attempts} transient error: ${e?.message || e}`);
      await new Promise((r) => setTimeout(r, 3000 + attempts * 1500));
      continue;
    }
    providersUsed.add(`gemini:${model}`);

    let parsed: any[];
    try {
      const json = safeJsonParse<any>(rawText);
      parsed = Array.isArray(json) ? json : [];
    } catch {
      invalidRejected += needed;
      continue;
    }

    const validCandidates: CandidateTreQuestion[] = [];
    for (const raw of parsed) {
      const res = validateTreCandidate(raw, plan);
      if (!res.ok || !res.question) {
        invalidRejected++;
        continue;
      }
      validCandidates.push(res.question);
    }

    if (validCandidates.length === 0) continue;

    // Step B: Batch embeddings BEFORE verification (saves quota on duplicates — exact GATE parity)
    const preStems = validCandidates.map((q) => `${q.subjectName}: ${q.text}`);
    let preEmbeddings: number[][] | null = null;
    try {
      preEmbeddings = await generateEmbeddingsBatch(preStems);
      if (preEmbeddings && preEmbeddings.length === validCandidates.length) {
        embeddingDedupActive = true;
      } else {
        preEmbeddings = null;
      }
    } catch {
      preEmbeddings = null;
    }

    // Step C: Multi-layer dedup against ALL historical TRE questions + current accepted batch
    const dedupPassed: { cand: CandidateTreQuestion; fp: string; skel: string; tokens: string[]; embedding?: number[] }[] = [];
    for (let i = 0; i < validCandidates.length; i++) {
      const cand = validCandidates[i];
      const fp = normalizeQuestionFingerprint(cand.text);
      const skel = buildNumericSkeleton(cand.text);
      const tokens = extractSemanticTokens(cand.text);
      const embedding = preEmbeddings ? preEmbeddings[i] : undefined;

      const dupCheck = checkQuestionDuplicate(
        { fingerprint: fp, numericSkeleton: skel, tokens, embedding },
        referenceRecords
      );
      if (dupCheck.isDuplicate) {
        duplicatesRejected++;
        continue;
      }
      dedupPassed.push({ cand, fp, skel, tokens, embedding });
    }

    if (dedupPassed.length === 0) continue;

    // Step D: Mandatory 2-Pass Independent Verification Gate (blind solve + bilingual proofread/audit)
    const verification = await verifyTreQuestionsTwoPass(dedupPassed.map((d) => d.cand));
    invalidRejected += verification.rejected.length;
    pass2FixesApplied += verification.fixesApplied;

    if (verification.approved.length === 0) continue;

    // Step E: Post-Pass-2 re-check dedup (in case Pass 2 reworded a stem) & enforce verification flags
    const newlyAccepted: ValidatedTreQuestion[] = [];
    for (const q of verification.approved) {
      if (accepted.length >= targetCount) break;
      if (q.pass1Verified !== true || q.pass2Verified !== true) {
        invalidRejected++;
        continue;
      }

      const fp = normalizeQuestionFingerprint(q.text);
      const orig =
        dedupPassed.find((d) => d.fp === fp) ||
        dedupPassed.find((d) => d.cand.correctAnswer === q.correctAnswer && d.cand.topic === q.topic);
      const skel = orig?.skel || buildNumericSkeleton(q.text);
      const tokens = orig?.tokens || extractSemanticTokens(q.text);
      const emb = orig?.embedding;

      const recheckDup = checkQuestionDuplicate(
        { fingerprint: fp, numericSkeleton: skel, tokens, embedding: emb },
        referenceRecords
      );
      if (recheckDup.isDuplicate) {
        duplicatesRejected++;
        continue;
      }

      const id = uuidv4();

      const finalDoc: ValidatedTreQuestion = {
        ...q,
        id,
        fingerprint: fp,
        numericSkeleton: skel,
        tokens,
        embedding: emb,
        provider: 'gemini',
        model,
      };

      accepted.push(finalDoc);
      newlyAccepted.push(finalDoc);
      referenceRecords.push({
        id,
        fingerprint: fp,
        numericSkeleton: skel,
        tokens,
        text: q.text,
        embedding: emb,
      });

      if (attempts > 1) replacementsGenerated++;
      params.onProgress?.(1);
    }

    if (newlyAccepted.length > 0 && params.onPersistBatch) {
      await params.onPersistBatch(newlyAccepted);
    }
  }

  return {
    accepted,
    duplicatesRejected,
    invalidRejected,
    replacementsGenerated,
    pass2FixesApplied,
    embeddingDedupActive,
    providersUsed,
  };
}

export interface TreGenerationResult {
  success: boolean;
  quizId: string;
  quizDate: string;
  dayType: TreDayType;
  status: 'PUBLISHED' | 'PARTIAL' | 'GENERATING' | 'FAILED';
  totalQuestions?: number;
  failureReason?: string;
}

/**
 * Generates and atomically publishes a bilingual (Hindi + English) TRE DailyQuiz for the given date.
 * - FULL_MERIT (default daily paper): EXACT 120 Qs / 120 mins = Part II GS (40 Qs, order 1–40) + Part III Music (80 Qs, order 41–120).
 * - Optional `sections: ['GS']` or `['MUSIC']` enables staged cron execution (5:00 / 5:05 / 5:12 AM IST) so every Vercel call stays safely under 300s.
 * - Checkpoints every accepted batch immediately (isPublished: false, publishedInQuizId: quizId) so retries resume without losing Gemini work.
 * - Legacy MUSIC / GENERAL overrides stay supported at 80 Qs / 80 mins.
 */
export async function generateTreDailyQuiz(options?: {
  quizDate?: string;
  dayTypeOverride?: TreDayType;
  sections?: ('GS' | 'MUSIC')[];
}): Promise<TreGenerationResult> {
  await ensureExamsAndGateSubjectsSeeded();
  await connectToDatabase();

  const quizDate = options?.quizDate || getTodayDateIST();
  const dayType: TreDayType = options?.dayTypeOverride || getTreDayMode(quizDate);
  const targetTotal = dayType === 'FULL_MERIT' ? TRE_TOTAL_DAILY_QUESTIONS : 80;
  const durationMinutes = dayType === 'FULL_MERIT' ? TRE_DAILY_DURATION_MINUTES : 80;
  const lockOwner = uuidv4();
  const nowIso = new Date().toISOString();
  const deadlineMs = Date.now() + 240_000; // Leave 60s buffer under Vercel 300s hard timeout

  const existing = (await DailyQuiz.findOne({ examCode: 'TRE', quizDate }).lean()) as any;

  // NEVER overwrite already-published historical 80-Q ('MUSIC' | 'GENERAL') or 120-Q ('FULL_MERIT') quizzes unless explicitly overridden
  if (existing?.status === 'PUBLISHED' && !options?.dayTypeOverride) {
    const qCount = await DailyQuizQuestion.countDocuments({ dailyQuizId: existing.id, examCode: 'TRE' });
    const expectedExisting = existing.totalQuestions || (existing.dayType === 'FULL_MERIT' ? TRE_TOTAL_DAILY_QUESTIONS : 80);
    if (qCount === expectedExisting && qCount > 0) {
      return {
        success: true,
        quizId: existing.id,
        quizDate,
        dayType: (existing.dayType as TreDayType) || dayType,
        status: 'PUBLISHED',
        totalQuestions: qCount,
      };
    }
  }

  if (existing?.status === 'GENERATING' && existing.lockedAt) {
    const lockAge = Date.now() - new Date(existing.lockedAt).getTime();
    if (lockAge < LOCK_STALE_MS) {
      return {
        success: false,
        quizId: existing.id,
        quizDate,
        dayType: (existing.dayType as TreDayType) || dayType,
        status: 'GENERATING',
        failureReason: 'TRE daily quiz generation is already in progress.',
      };
    }
  }

  const musicCurriculum =
    dayType === 'FULL_MERIT' || dayType === 'MUSIC' ? getTreMusicCurriculumDay(quizDate) : null;
  const gsCurriculum = dayType === 'FULL_MERIT' ? getTreGsCurriculumDay(quizDate) : null;

  const quizId = existing?.id || uuidv4();
  const title =
    dayType === 'FULL_MERIT'
      ? `Daily Streak Quiz — TRE Music Merit Paper (${quizDate})`
      : dayType === 'MUSIC'
      ? `Daily Streak Quiz — TRE Music (${quizDate})`
      : `Daily Streak Quiz — TRE General Studies (${quizDate})`;
  const description =
    dayType === 'FULL_MERIT' && musicCurriculum
      ? `120 bilingual (Hindi + English) BPSC TRE Merit Qs in 120 mins • Part A: GK, GS, Mathematics & Current Affairs (40 Qs: Math 10, History 8, Geography 7, Science 8, Current Affairs 7) + Part B: Music (80 Qs) • Medium-to-Hard (40% / 35% / 25%) • Simple clear English.`
      : dayType === 'MUSIC' && musicCurriculum
      ? `80 bilingual (Hindi + English) BPSC TRE Music Qs in 80 mins • Stage ${musicCurriculum.stage} (${musicCurriculum.stageName}) • Historical 10-unit weightage & 4-layer verification.`
      : '80 bilingual (Hindi + English) questions across Math, Modern History, Indian & Global Geography, Science, English & Hindi in one holistic 80-minute timed exam.';

  // Resume support: read any unpublished checkpoint questions already verified for THIS quizId & dayType
  const canResume = existing?.status !== 'PUBLISHED' && (!existing?.dayType || existing.dayType === dayType);
  const checkpointedDocs = canResume
    ? ((await Question.find({
        examCode: 'TRE',
        publishedInQuizId: quizId,
        isPublished: false,
        'metadata.pass1Verified': true,
        'metadata.pass2Verified': true,
      })
        .select('id subjectCode difficulty curriculumMeta metadata')
        .lean()) as any[])
    : [];

  await DailyQuiz.findOneAndUpdate(
    { examCode: 'TRE', quizDate },
    {
      $set: {
        id: quizId,
        examCode: 'TRE',
        quizDate,
        title,
        description,
        totalQuestions: targetTotal,
        durationMinutes,
        dayType,
        ...(musicCurriculum
          ? {
              curriculumMeta: {
                stage: musicCurriculum.stage,
                stageName: musicCurriculum.stageName,
                weekNumber: musicCurriculum.weekNumber,
                dayNumber: musicCurriculum.dayNumber,
                focusSummary: musicCurriculum.focusSummary,
              },
            }
          : {}),
        status: 'GENERATING',
        failureReason: null,
        progressValidated: checkpointedDocs.length,
        progressTarget: targetTotal,
        lockOwner,
        lockedAt: nowIso,
      },
      $setOnInsert: {
        createdAt: nowIso,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  try {
    // Load ALL historical TRE questions (published AND checkpointed) for persistent no-repeat dedup
    const historicalDocs = (await Question.find(
      { examCode: 'TRE' },
      { id: 1, subjectCode: 1, fingerprint: 1, numericSkeleton: 1, tokens: 1, text: 1, embedding: 1 }
    ).lean()) as any[];

    const referenceRecords: DedupReferenceRecord[] = historicalDocs.map((d) => ({
      id: d.id,
      fingerprint: d.fingerprint,
      numericSkeleton: d.numericSkeleton || buildNumericSkeleton(d.text),
      tokens: Array.isArray(d.tokens) && d.tokens.length > 0 ? d.tokens : extractSemanticTokens(d.text),
      text: d.text,
      embedding: Array.isArray(d.embedding) && d.embedding.length > 0 ? d.embedding : undefined,
    }));

    const avoidBySubject = new Map<string, string[]>();
    for (const d of historicalDocs) {
      const list = avoidBySubject.get(d.subjectCode) || [];
      if (list.length < 40) list.push(d.text);
      avoidBySubject.set(d.subjectCode, list);
    }

    const allPlans = buildTrePlans(dayType, musicCurriculum, gsCurriculum?.gsPlans || null);
    const activeSectionSet =
      dayType === 'FULL_MERIT' && Array.isArray(options?.sections) && options.sections.length > 0
        ? new Set<'GS' | 'MUSIC'>(options.sections)
        : null;
    const plans = activeSectionSet
      ? allPlans.filter((p) => p.section === 'GS' || p.section === 'MUSIC' ? activeSectionSet.has(p.section) : true)
      : allPlans;
    const allPlanLabelSet = new Set(allPlans.map((p) => p.label));

    // Group checkpointed unpublished docs by unit label (syllabusUnit || subjectCode)
    const checkpointByUnit = new Map<string, any[]>();
    for (const doc of checkpointedDocs) {
      const unitKey = doc.metadata?.syllabusUnit || doc.curriculumMeta?.unit || doc.subjectCode;
      if (!allPlanLabelSet.has(unitKey)) continue;
      const arr = checkpointByUnit.get(unitKey) || [];
      arr.push(doc);
      checkpointByUnit.set(unitKey, arr);
    }

    const unitTotals = new Map<string, number>();
    let totalDuplicatesRejected = 0;
    let totalInvalidRejected = 0;
    let totalReplacements = 0;
    let totalPass2Fixes = 0;
    let anyEmbeddingDedup = false;
    const allProviders = new Set<string>();
    let progressCount = checkpointedDocs.filter((d) =>
      allPlanLabelSet.has(d.metadata?.syllabusUnit || d.curriculumMeta?.unit || d.subjectCode)
    ).length;
    let progressWrite = Promise.resolve();

    const updateProgress = (delta: number) => {
      progressCount += delta;
      const snap = progressCount;
      progressWrite = progressWrite.then(async () => {
        await DailyQuiz.updateOne({ id: quizId, lockOwner }, { $set: { progressValidated: snap } }).catch(() => {});
      });
    };

    const persistBatch = async (plan: TreBatchPlan, docs: ValidatedTreQuestion[]) => {
      const savedAt = new Date().toISOString();
      const dbDocs = docs.map((q) => ({
        id: q.id,
        examCode: 'TRE',
        subjectCode: q.subjectCode,
        subjectName: q.subjectName,
        topic: q.topic,
        questionType: 'MCQ',
        difficulty: q.difficulty,
        text: q.text,
        options: q.options,
        textHi: q.textHi,
        optionsHi: q.optionsHi,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        explanationHi: q.explanationHi,
        fingerprint: q.fingerprint,
        numericSkeleton: q.numericSkeleton,
        tokens: q.tokens,
        embedding: q.embedding || [],
        source: 'ai-daily',
        generatedDate: quizDate,
        isPublished: false, // Checkpointed until exact targetTotal is achieved!
        publishedInQuizId: quizId,
        ...(musicCurriculum
          ? {
              curriculumMeta: {
                stage: musicCurriculum.stage,
                weekNumber: musicCurriculum.weekNumber,
                dayNumber: musicCurriculum.dayNumber,
                unit: plan.syllabusUnit || q.subjectCode,
              },
            }
          : {}),
        metadata: {
          treMusicRelevant: q.subjectCode === 'MUSIC',
          syllabusUnit: plan.syllabusUnit || undefined,
          questionCategory: q.questionCategory || 'conceptual',
          academicBasis: q.academicBasis || '',
          isModelledPractice: true,
          layerVerifiedCount: q.layerVerifiedCount || 4,
          provider: q.provider || 'gemini',
          model: q.model || 'gemini-2.5-flash',
          marks: 1,
          pass1Verified: true,
          pass2Verified: true,
          verifiedAt: savedAt,
          verificationNotes: q.verificationNotes || '4-layer verified',
        },
        createdAt: savedAt,
      }));
      // ordered: false ensures a rare unique-index race never drops the rest of the batch
      await Question.insertMany(dbDocs, { ordered: false }).catch((err: any) => {
        if (err?.code !== 11000 && !Array.isArray(err?.writeErrors)) {
          throw err;
        }
      });
    };

    const CONCURRENCY = dayType === 'FULL_MERIT' ? 6 : 5;
    let cursor = 0;
    const workerErrors: string[] = [];

    const runWorker = async () => {
      while (cursor < plans.length) {
        const idx = cursor++;
        const plan = plans[idx];
        const existingForUnit = checkpointByUnit.get(plan.label) || [];
        const needed = Math.max(0, plan.count - existingForUnit.length);
        if (needed === 0) {
          unitTotals.set(plan.label, plan.count);
          continue;
        }
        if (Date.now() > deadlineMs) {
          unitTotals.set(plan.label, existingForUnit.length);
          workerErrors.push(`${plan.label}: ${existingForUnit.length}/${plan.count} (paused at timeout safety buffer)`);
          continue;
        }
        try {
          const res = await generateTreBatch({
            plan,
            neededOverride: needed,
            quizDate,
            referenceRecords,
            globalAvoidTexts: avoidBySubject.get(plan.subjectCode) || [],
            deadlineMs,
            onProgress: updateProgress,
            onPersistBatch: (batchDocs) => persistBatch(plan, batchDocs),
          });
          const haveCount = existingForUnit.length + res.accepted.length;
          unitTotals.set(plan.label, haveCount);
          totalDuplicatesRejected += res.duplicatesRejected;
          totalInvalidRejected += res.invalidRejected;
          totalReplacements += res.replacementsGenerated;
          totalPass2Fixes += res.pass2FixesApplied;
          if (res.embeddingDedupActive) anyEmbeddingDedup = true;
          res.providersUsed.forEach((p) => allProviders.add(p));

          if (haveCount < plan.count) {
            workerErrors.push(`${plan.label}: ${haveCount}/${plan.count} verified unique questions`);
          }
        } catch (err: any) {
          unitTotals.set(plan.label, existingForUnit.length);
          workerErrors.push(`${plan.label}: ${err?.message || String(err)}`);
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => runWorker()));
    await progressWrite;

    // Reload authoritative checkpointed verified rows directly from DB before publishing
    const verifiedDbDocs = (await Question.find({
      examCode: 'TRE',
      publishedInQuizId: quizId,
      isPublished: false,
      'metadata.pass1Verified': true,
      'metadata.pass2Verified': true,
    })
      .select('id subjectCode difficulty curriculumMeta metadata createdAt')
      .lean()) as any[];

    const byPlanUnit = new Map<string, any[]>();
    for (const d of verifiedDbDocs) {
      const k = d.metadata?.syllabusUnit || d.curriculumMeta?.unit || d.subjectCode;
      if (!allPlanLabelSet.has(k)) continue;
      const arr = byPlanUnit.get(k) || [];
      arr.push(d);
      byPlanUnit.set(k, arr);
    }

    const chosenGs: any[] = [];
    const chosenMusic: any[] = [];
    const chosenLegacy: any[] = [];
    const missingUnits: string[] = [];

    for (const p of allPlans) {
      const bucket = byPlanUnit.get(p.label) || [];
      if (bucket.length < p.count) {
        missingUnits.push(`${p.label} (${bucket.length}/${p.count})`);
        continue;
      }
      const picked = bucket.slice(0, p.count);
      if (p.section === 'GS') chosenGs.push(...picked);
      else if (p.section === 'MUSIC') chosenMusic.push(...picked);
      else chosenLegacy.push(...picked);
    }

    const readyTotal = chosenGs.length + chosenMusic.length + chosenLegacy.length;
    // Mandatory Part A 5-subject safety assertion (Mathematics can NEVER be omitted!)
    const partAMathCount = dayType === 'FULL_MERIT' ? (byPlanUnit.get('GS_MATH') || []).length : 1;
    const partAHistCount = dayType === 'FULL_MERIT' ? (byPlanUnit.get('GS_HISTORY') || []).length : 1;
    const partAGeoCount = dayType === 'FULL_MERIT' ? (byPlanUnit.get('GS_GEOGRAPHY') || []).length : 1;
    const partASciCount = dayType === 'FULL_MERIT' ? (byPlanUnit.get('GS_SCIENCE') || []).length : 1;
    const partACaCount = dayType === 'FULL_MERIT' ? (byPlanUnit.get('GS_CA_GA') || []).length : 1;
    const missingPartAMandatory =
      dayType === 'FULL_MERIT' &&
      (partAMathCount < 10 || partAHistCount < 8 || partAGeoCount < 7 || partASciCount < 8 || partACaCount < 7);

    if (
      missingUnits.length > 0 ||
      readyTotal !== targetTotal ||
      missingPartAMandatory ||
      (dayType === 'FULL_MERIT' && (chosenGs.length !== TRE_GS_DAILY_QUESTIONS || chosenMusic.length !== TRE_MUSIC_DAILY_QUESTIONS))
    ) {
      const checkpointedValid = allPlans.reduce((acc, p) => acc + Math.min((byPlanUnit.get(p.label) || []).length, p.count), 0);
      // If running a partial stage (e.g. Stage 1 GS-only) and every requested section unit finished, leave lock released cleanly for Stage 2!
      const requestedMissing = plans.filter((p) => (byPlanUnit.get(p.label) || []).length < p.count);
      if (activeSectionSet && requestedMissing.length === 0) {
        await DailyQuiz.updateOne(
          { id: quizId },
          {
            $set: {
              status: 'GENERATING',
              progressValidated: checkpointedValid,
              failureReason: null,
              lockedAt: null,
              lockOwner: null,
            },
          }
        );
        return {
          success: true,
          quizId,
          quizDate,
          dayType,
          status: 'PARTIAL',
          totalQuestions: checkpointedValid,
        };
      }
      const reason = `Checkpointed ${checkpointedValid}/${targetTotal} verified questions — retry to resume remaining units only. Missing: ${missingUnits.join(', ') || workerErrors.join('; ')}`;
      await DailyQuiz.updateOne(
        { id: quizId },
        {
          $set: {
            status: 'FAILED',
            progressValidated: checkpointedValid,
            failureReason: reason,
            lockedAt: null,
            lockOwner: null,
          },
        }
      );
      return { success: false, quizId, quizDate, dayType, status: 'FAILED', failureReason: reason };
    }

    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    // Order strictly: FULL_MERIT -> Part II GS (Q1–40), then Part III Music (Q41–120)
    const orderedDocs =
      dayType === 'FULL_MERIT'
        ? [...shuffle(chosenGs), ...shuffle(chosenMusic)]
        : dayType === 'MUSIC'
        ? shuffle(chosenMusic)
        : shuffle(chosenLegacy);

    const bySubject: Record<string, number> = {};
    const byDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0, advanced: 0 };
    for (const q of orderedDocs) {
      const key = q.metadata?.syllabusUnit || q.subjectCode;
      bySubject[key] = (bySubject[key] || 0) + 1;
      byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    }

    const publishedAt = new Date().toISOString();
    const chosenIds = orderedDocs.map((q) => q.id);

    const linkDocs = orderedDocs.map((q, idx) => ({
      id: uuidv4(),
      dailyQuizId: quizId,
      examCode: 'TRE',
      questionId: q.id,
      order: idx + 1,
    }));

    const statsPayload = {
      bySubject,
      byDifficulty,
      byType: { MCQ: targetTotal },
      gsCount: chosenGs.length,
      musicCount: chosenMusic.length,
      duplicatesRejected: totalDuplicatesRejected,
      invalidRejected: totalInvalidRejected,
      replacementsGenerated: totalReplacements,
      embeddingDedupActive: anyEmbeddingDedup,
      twoPassVerifiedCount: orderedDocs.length,
      pass2FixesApplied: totalPass2Fixes,
      provider: Array.from(allProviders).join(', ') || 'gemini',
    };

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (existing?.id) {
          await DailyQuizQuestion.deleteMany({ dailyQuizId: quizId, examCode: 'TRE' }, { session });
        }
        await Question.updateMany(
          { examCode: 'TRE', id: { $in: chosenIds } },
          { $set: { isPublished: true, generatedDate: quizDate, publishedInQuizId: quizId } },
          { session }
        );
        await DailyQuizQuestion.insertMany(linkDocs, { session });
        await DailyQuiz.updateOne(
          { id: quizId },
          {
            $set: {
              status: 'PUBLISHED',
              totalQuestions: targetTotal,
              durationMinutes,
              failureReason: null,
              progressValidated: targetTotal,
              progressTarget: targetTotal,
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

    return {
      success: true,
      quizId,
      quizDate,
      dayType,
      status: 'PUBLISHED',
      totalQuestions: targetTotal,
    };
  } catch (err: any) {
    const reason = err?.message || 'Unexpected error during TRE daily quiz generation';
    console.error('[TRE-Gen] Fatal error:', err);
    await DailyQuiz.updateOne(
      { id: quizId },
      { $set: { status: 'FAILED', failureReason: reason, lockedAt: null, lockOwner: null } }
    ).catch(() => {});
    return { success: false, quizId, quizDate, dayType, status: 'FAILED', failureReason: reason };
  }
}
