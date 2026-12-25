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
  TRE_TOTAL_DAILY_QUESTIONS,
  TRE_DAILY_DURATION_MINUTES,
  TreDayType,
  getTreDayMode,
} from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { safeJsonParse } from '@/lib/services/gemini';
import {
  buildNumericSkeleton,
  checkQuestionDuplicate,
  DedupReferenceRecord,
  extractSemanticTokens,
  generateEmbeddingsBatch,
  normalizeQuestionFingerprint,
} from '@/lib/services/question-dedup';
import { CandidateTreQuestion, verifyTreQuestionsTwoPass } from '@/lib/services/tre-verifier';

const GEMINI_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
];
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
  subjectCode: string;
  subjectName: string;
  focusTopic: string;
  count: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
}

const MUSIC_BATCH_TOPICS = [
  { label: 'Naad-Shruti-Swara', focus: 'Naad, Shruti (22 Shrutis), Swara (Shuddha/Komal/Tivra), Saptak, Alankar, and basic acoustic concepts of Indian music', count: 10 },
  { label: 'Thaats-Bhatkhande', focus: 'The 10 Thaats of Bhatkhande (Bilawal, Kalyan, Khamaj, Bhairav, Bhairavi, Asavari, Todi, Poorvi, Marwa, Kafi), Ashraya ragas, and classification', count: 10 },
  { label: 'Raga-Lakshana', focus: 'Raga rules: Vadi, Samvadi, Anuvadi, Vivadi, Pakad, Aroha-Avaroha, Jati (Audav/Shadav/Sampurna), Time theory (Sandhiprakash, Purvanga/Uttaranga)', count: 10 },
  { label: 'Tala-Layakari', focus: 'Tala theory & major Talas: Matra, Vibhag, Sam, Tali, Khali, Teental, Ektaal, Chautaal, Jhaptal, Rupak, Dadra, Keherwa, Dhamar, Tilwada, Sultaal, Layakari', count: 10 },
  { label: 'Musical-Forms', focus: 'Classical, semi-classical & folk forms: Dhrupad, Dhamar, Khayal (Bada/Chhota), Thumri, Tappa, Tarana, Bhajan, Ghazal, Chaiti, Kajri, Folk music of Bihar', count: 10 },
  { label: 'Gharanas-Masters', focus: 'Gharanas & eminent musicians: Gwalior, Agra, Kirana, Patiala, Jaipur-Atrauli, Banaras, Delhi, Maihar, Senia; maestros & Padma/Bharat Ratna awardees', count: 10 },
  { label: 'Granthas-History', focus: 'Musicological treatises & history: Natyashastra (Bharata), Brihaddeshi (Matanga), Sangeet Ratnakara (Sharangadeva), Sangeet Parijat (Ahobal), Bhatkhande, Paluskar, Amir Khusrau, Tansen', count: 10 },
  { label: 'Instruments-Carnatic', focus: 'Vadyavarga (Tat, Sushir, Avanaddha, Ghana), tuning/playing techniques, Bhatkhande & Paluskar notation systems, and Carnatic music fundamentals (Melakarta, 7 Suladi Talas)', count: 10 },
];

function buildTrePlans(dayType: TreDayType): TreBatchPlan[] {
  if (dayType === 'MUSIC') {
    const musicSubj = TRE_SUBJECT_BY_CODE.MUSIC;
    return MUSIC_BATCH_TOPICS.map((t) => ({
      label: t.label,
      subjectCode: musicSubj.code,
      subjectName: musicSubj.name,
      focusTopic: t.focus,
      count: t.count,
      easyCount: 3,
      mediumCount: 5,
      hardCount: 2,
    }));
  }

  // GENERAL (alternate) day: Math 15, Hist 15, Ind Geo 10, Glo Geo 10, Sci 10, Eng 10, Hin 10 = 80
  return TRE_SUBJECTS.filter((s) => s.generalDayCount > 0).map((s) => {
    const c = s.generalDayCount;
    const easyCount = Math.max(2, Math.floor(c * 0.25));
    const hardCount = Math.max(2, Math.floor(c * 0.25));
    const mediumCount = c - easyCount - hardCount;
    return {
      label: s.code,
      subjectCode: s.code,
      subjectName: s.name,
      focusTopic: s.topics.join('; '),
      count: c,
      easyCount,
      mediumCount,
      hardCount,
    };
  });
}

async function callGeminiTre(prompt: string): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');

  let lastError: Error | null = null;
  for (const model of GEMINI_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            cache: 'no-store',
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

        if (res.status === 429 || res.status === 503) {
          lastError = new Error(`${model} HTTP ${res.status}`);
          const delayMs = attempt === 1 ? 1500 + Math.floor(Math.random() * 800) : 3500 + Math.floor(Math.random() * 1000);
          await new Promise((r) => setTimeout(r, delayMs));
          if (attempt === 1) continue;
          break;
        }
        if (!res.ok) {
          const errText = await res.text();
          lastError = new Error(`${model} HTTP ${res.status}: ${errText.slice(0, 180)}`);
          break; // Try next fallback model instead of hard-failing
        }
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error(`${model} returned empty content`);
        return { text: text.trim(), model };
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt === 1) await new Promise((r) => setTimeout(r, 1200));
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

function validateTreCandidate(raw: any, plan: TreBatchPlan): { ok: boolean; question?: CandidateTreQuestion; reason?: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'Invalid object' };
  const text = String(raw.text || raw.questionEn || '').trim();
  const textHi = String(raw.textHi || raw.questionHi || '').trim();
  const options = normalizeOptions(raw.options || raw.optionsEn);
  const optionsHi = normalizeOptions(raw.optionsHi);
  const correctAnswer = String(raw.correctAnswer || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
  const explanation = String(raw.explanation || '').trim();
  const explanationHi = String(raw.explanationHi || '').trim();
  const diffRaw = String(raw.difficulty || 'medium').toLowerCase();
  const difficulty: 'easy' | 'medium' | 'hard' =
    diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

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

  return {
    ok: true,
    question: {
      subjectCode: plan.subjectCode,
      subjectName: plan.subjectName,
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

  return `You are a senior BPSC TRE & STET paper setter creating official-standard bilingual exam questions for date ${quizDate}.

Generate EXACTLY ${needed} ${isReplacement ? 'REPLACEMENT ' : ''}brand-new, factual, typo-free Multiple Choice Questions (4 options A, B, C, D) from:
- Subject: "${plan.subjectName}"
- Focus area: ${plan.focusTopic}
- Target difficulty mix: easy=${plan.easyCount}, medium=${plan.mediumCount}, hard=${plan.hardCount}

STRICT QUALITY RULES:
1. ${langRule}
2. Every question must be self-contained, factual, unambiguous, with EXACTLY ONE indisputable correct option.
3. ZERO typing errors, spelling mistakes, literal \\uXXXX escapes, or duplicate options.
4. For Math questions, double-check every arithmetic calculation TWICE.
5. For Music questions, double-check all raga thaats, vadi/samvadi, tala matras/vibhags/tali/khali, grantha authors, and gharanas.
6. Write point-wise explanations:
   - "explanation": "Step 1: [Core fact/rule]. Step 2: [Application/derivation]. Step 3: [Why option X is right and distractors are wrong]."
   - "explanationHi": "चरण 1: [मुख्य तथ्य/नियम]। चरण 2: [विश्लेषण]। चरण 3: [विकल्प X क्यों सही है]।"
7. NEVER include draft monologue ("wait", "let me check", "hmm").
${avoidBlock}

Return ONLY a valid JSON array of EXACTLY ${needed} objects (no markdown fences):
[
  {
    "topic": "Specific topic",
    "difficulty": "medium",
    "text": "Complete question in English...",
    "options": ["A. First", "B. Second", "C. Third", "D. Fourth"],
    "textHi": "हिन्दी में पूर्ण प्रश्न...",
    "optionsHi": ["A. पहला", "B. दूसरा", "C. तीसरा", "D. चौथा"],
    "correctAnswer": "A",
    "explanation": "Step 1: ... Step 2: ... Step 3: ...",
    "explanationHi": "चरण 1: ... चरण 2: ... चरण 3: ..."
  }
]`;
}

async function generateTreBatch(params: {
  plan: TreBatchPlan;
  quizDate: string;
  referenceRecords: DedupReferenceRecord[];
  globalAvoidTexts: string[];
  onProgress?: (delta: number) => void;
}): Promise<{
  accepted: ValidatedTreQuestion[];
  duplicatesRejected: number;
  invalidRejected: number;
  replacementsGenerated: number;
  pass2FixesApplied: number;
  embeddingDedupActive: boolean;
  providersUsed: Set<string>;
}> {
  const { plan, quizDate, referenceRecords, globalAvoidTexts } = params;
  const accepted: ValidatedTreQuestion[] = [];
  let duplicatesRejected = 0;
  let invalidRejected = 0;
  let replacementsGenerated = 0;
  let pass2FixesApplied = 0;
  let embeddingDedupActive = false;
  const providersUsed = new Set<string>();

  let attempts = 0;
  const MAX_ATTEMPTS = 6;

  while (accepted.length < plan.count && attempts < MAX_ATTEMPTS) {
    attempts++;
    const needed = plan.count - accepted.length;
    if (needed <= 0) break;

    const avoidList = [
      ...accepted.map((a) => a.text),
      ...globalAvoidTexts.slice(0, 25),
    ];

    const prompt = buildTrePrompt({
      plan,
      needed: Math.min(needed + (attempts > 1 ? 2 : 0), 12),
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
    for (const q of verification.approved) {
      if (accepted.length >= plan.count) break;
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
  status: 'PUBLISHED' | 'GENERATING' | 'FAILED';
  totalQuestions?: number;
  failureReason?: string;
}

/**
 * Generates and atomically publishes an 80-question, 80-minute bilingual (Hindi + English)
 * TRE DailyQuiz for the given date.
 * - MUSIC day: 80 Music questions
 * - GENERAL day: 80 questions across Math, Modern History, Indian Geo, Global Geo, Science, English, Hindi
 */
export async function generateTreDailyQuiz(options?: {
  quizDate?: string;
  dayTypeOverride?: TreDayType;
}): Promise<TreGenerationResult> {
  await ensureExamsAndGateSubjectsSeeded();
  await connectToDatabase();

  const quizDate = options?.quizDate || getTodayDateIST();
  const dayType: TreDayType = options?.dayTypeOverride || getTreDayMode(quizDate);
  const lockOwner = uuidv4();
  const nowIso = new Date().toISOString();

  const existing = (await DailyQuiz.findOne({ examCode: 'TRE', quizDate }).lean()) as any;

  if (existing?.status === 'PUBLISHED' && !options?.dayTypeOverride) {
    const qCount = await DailyQuizQuestion.countDocuments({ dailyQuizId: existing.id, examCode: 'TRE' });
    if (qCount === TRE_TOTAL_DAILY_QUESTIONS) {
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

  const quizId = existing?.id || uuidv4();
  const title =
    dayType === 'MUSIC'
      ? `Daily Streak Quiz — TRE Music (${quizDate})`
      : `Daily Streak Quiz — TRE General Studies (${quizDate})`;
  const description =
    dayType === 'MUSIC'
      ? '80 bilingual (Hindi + English) Music questions in one holistic 80-minute timed exam.'
      : '80 bilingual (Hindi + English) questions across Math, Modern History, Indian & Global Geography, Science, English & Hindi in one holistic 80-minute timed exam.';

  await DailyQuiz.findOneAndUpdate(
    { examCode: 'TRE', quizDate },
    {
      $set: {
        id: quizId,
        examCode: 'TRE',
        quizDate,
        title,
        description,
        totalQuestions: TRE_TOTAL_DAILY_QUESTIONS,
        durationMinutes: TRE_DAILY_DURATION_MINUTES,
        dayType,
        status: 'GENERATING',
        failureReason: null,
        progressValidated: 0,
        progressTarget: TRE_TOTAL_DAILY_QUESTIONS,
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
    // Load ALL historical TRE questions for persistent no-repeat dedup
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

    const plans = buildTrePlans(dayType);
    const allAccepted: ValidatedTreQuestion[] = [];
    let totalDuplicatesRejected = 0;
    let totalInvalidRejected = 0;
    let totalReplacements = 0;
    let totalPass2Fixes = 0;
    let anyEmbeddingDedup = false;
    const allProviders = new Set<string>();
    let progressCount = 0;
    let progressWrite = Promise.resolve();

    const updateProgress = (delta: number) => {
      progressCount += delta;
      const snap = progressCount;
      progressWrite = progressWrite.then(async () => {
        await DailyQuiz.updateOne({ id: quizId, lockOwner }, { $set: { progressValidated: snap } }).catch(() => {});
      });
    };

    const CONCURRENCY = 4; // Fast enough for Vercel 300s limit while 4-model failover absorbs 429/503 spikes
    let cursor = 0;
    const workerErrors: string[] = [];

    const runWorker = async () => {
      while (cursor < plans.length) {
        const idx = cursor++;
        const plan = plans[idx];
        try {
          const res = await generateTreBatch({
            plan,
            quizDate,
            referenceRecords,
            globalAvoidTexts: avoidBySubject.get(plan.subjectCode) || [],
            onProgress: updateProgress,
          });
          allAccepted.push(...res.accepted);
          totalDuplicatesRejected += res.duplicatesRejected;
          totalInvalidRejected += res.invalidRejected;
          totalReplacements += res.replacementsGenerated;
          totalPass2Fixes += res.pass2FixesApplied;
          if (res.embeddingDedupActive) anyEmbeddingDedup = true;
          res.providersUsed.forEach((p) => allProviders.add(p));

          if (res.accepted.length < plan.count) {
            workerErrors.push(`${plan.label}: ${res.accepted.length}/${plan.count} verified unique questions`);
          }
        } catch (err: any) {
          workerErrors.push(`${plan.label}: ${err?.message || String(err)}`);
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => runWorker()));
    await progressWrite;

    if (allAccepted.length !== TRE_TOTAL_DAILY_QUESTIONS || workerErrors.length > 0) {
      const reason =
        workerErrors.length > 0
          ? `Incomplete generation (${allAccepted.length}/${TRE_TOTAL_DAILY_QUESTIONS}). Issues: ${workerErrors.join('; ')}`
          : `Expected ${TRE_TOTAL_DAILY_QUESTIONS} questions, got ${allAccepted.length}. Refusing partial publish.`;
      await DailyQuiz.updateOne(
        { id: quizId },
        { $set: { status: 'FAILED', failureReason: reason, lockedAt: null, lockOwner: null } }
      );
      return { success: false, quizId, quizDate, dayType, status: 'FAILED', failureReason: reason };
    }

    // Shuffle cleanly
    const shuffled = [...allAccepted];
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
    const unverifiedCount = allAccepted.filter((q) => q.pass1Verified !== true || q.pass2Verified !== true).length;
    if (unverifiedCount > 0) {
      const reason = `2-Pass verification assertion failed: ${unverifiedCount} question(s) lacked full Pass-1 + Pass-2 verification.`;
      await DailyQuiz.updateOne(
        { id: quizId },
        { $set: { status: 'FAILED', failureReason: reason, lockedAt: null, lockOwner: null } }
      );
      return { success: false, quizId, quizDate, dayType, status: 'FAILED', failureReason: reason };
    }

    const questionDocs = shuffled.map((q) => ({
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
      isPublished: true,
      publishedInQuizId: quizId,
      metadata: {
        treMusicRelevant: q.subjectCode === 'MUSIC',
        provider: q.provider || 'gemini',
        model: q.model || 'gemini-2.5-flash',
        marks: 1,
        pass1Verified: true,
        pass2Verified: true,
        verifiedAt: publishedAt,
        verificationNotes: q.verificationNotes || 'Pass 1 blind-solve matched; Pass 2 bilingual proofread clean',
      },
      createdAt: publishedAt,
    }));

    const linkDocs = shuffled.map((q, idx) => ({
      id: uuidv4(),
      dailyQuizId: quizId,
      examCode: 'TRE',
      questionId: q.id,
      order: idx + 1,
    }));

    const statsPayload = {
      bySubject,
      byDifficulty,
      byType: { MCQ: TRE_TOTAL_DAILY_QUESTIONS },
      duplicatesRejected: totalDuplicatesRejected,
      invalidRejected: totalInvalidRejected,
      replacementsGenerated: totalReplacements,
      embeddingDedupActive: anyEmbeddingDedup,
      twoPassVerifiedCount: shuffled.length,
      pass2FixesApplied: totalPass2Fixes,
      provider: Array.from(allProviders).join(', ') || 'gemini',
    };

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Remove previous link rows if admin overrode an existing quiz for this date
        if (existing?.id) {
          await DailyQuizQuestion.deleteMany({ dailyQuizId: quizId, examCode: 'TRE' }, { session });
        }
        await Question.insertMany(questionDocs, { session });
        await DailyQuizQuestion.insertMany(linkDocs, { session });
        await DailyQuiz.updateOne(
          { id: quizId },
          {
            $set: {
              status: 'PUBLISHED',
              failureReason: null,
              progressValidated: TRE_TOTAL_DAILY_QUESTIONS,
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
      totalQuestions: TRE_TOTAL_DAILY_QUESTIONS,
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
