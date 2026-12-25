import { GateDifficulty, GateQuestionType } from '@/lib/types';

export interface CandidateGateQuestion {
  subjectCode: string;
  subjectName: string;
  topic: string;
  questionType: GateQuestionType;
  difficulty: GateDifficulty;
  text: string;
  options: string[];
  correctAnswer: string;
  natRange?: { min: number; max: number };
  explanation: string;
  treMusicRelevant?: boolean;
  provider?: string;
  model?: string;
  marks?: number;
}

export interface DedupReferenceRecord {
  id: string;
  fingerprint: string;
  numericSkeleton: string;
  tokens: string[];
  text: string;
  embedding?: number[];
}

export interface DedupMatchResult {
  isDuplicate: boolean;
  reason?: 'exact' | 'skeleton' | 'lexical_bigram' | 'lexical_cosine' | 'semantic_embedding';
  similarity: number;
  matchedId?: string;
}

const STOPWORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'can', 'could', 'may',
  'might', 'must', 'of', 'in', 'to', 'for', 'with', 'on', 'at', 'from', 'by',
  'about', 'as', 'into', 'like', 'through', 'after', 'over', 'between', 'out',
  'against', 'during', 'without', 'before', 'under', 'around', 'among', 'and',
  'or', 'but', 'if', 'while', 'which', 'what', 'when', 'where', 'who', 'whom',
  'whose', 'why', 'how', 'that', 'this', 'these', 'those', 'then', 'than', 'it',
  'its', 'they', 'them', 'their', 'an', 'a', 'following', 'consider', 'given',
  'find', 'calculate', 'determine', 'value', 'correct', 'option', 'statement',
  'statements', 'true', 'false', 'choose', 'select', 'below', 'above',
]);

function lightStem(word: string): string {
  if (word.length <= 4) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.endsWith('ing') && word.length > 6) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function normalizeQuestionFingerprint(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/^q\s*\d+[.:)\s-]*/i, '')
    .replace(/^\d+[.:)\s-]+/, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/[`$]/g, '')
    .replace(/[^a-z0-9+\-*/=<>^_%\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildNumericSkeleton(text: string): string {
  return normalizeQuestionFingerprint(text)
    .replace(/\b\d+(?:\.\d+)?\b/g, '#')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSemanticTokens(text: string): string[] {
  const normalized = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map(lightStem);
}

function getBigrams(tokens: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    set.add(`${tokens[i]}_${tokens[i + 1]}`);
  }
  if (set.size === 0) {
    tokens.forEach((t) => set.add(t));
  }
  return set;
}

function jaccardSetSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function tokenCosineSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const t of tokensA) freqA.set(t, (freqA.get(t) || 0) + 1);
  for (const t of tokensB) freqB.set(t, (freqB.get(t) || 0) + 1);

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [t, cA] of freqA.entries()) {
    normA += cA * cA;
    const cB = freqB.get(t);
    if (cB) dot += cA * cB;
  }
  for (const cB of freqB.values()) normB += cB * cB;

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function vectorCosineSimilarity(a?: number[], b?: number[]): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Generates compact 256-dim dense embeddings using Gemini gemini-embedding-001 batchEmbedContents.
 * Gracefully returns null if API key is missing or endpoint fails.
 */
export async function generateEmbeddingsBatch(texts: string[]): Promise<number[][] | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || texts.length === 0) return null;

  try {
    const CHUNK = 50;
    const allVectors: number[][] = [];

    for (let i = 0; i < texts.length; i += CHUNK) {
      const slice = texts.slice(i, i + CHUNK);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            requests: slice.map((t) => ({
              model: 'models/gemini-embedding-001',
              content: { parts: [{ text: t.slice(0, 1200) }] },
              outputDimensionality: 256,
            })),
          }),
        }
      );

      if (!res.ok) {
        console.warn('Gemini batchEmbedContents non-OK:', res.status);
        return null;
      }

      const data = await res.json();
      const embeddings = data?.embeddings;
      if (!Array.isArray(embeddings) || embeddings.length !== slice.length) {
        return null;
      }

      for (const e of embeddings) {
        if (!Array.isArray(e?.values) || e.values.length === 0) return null;
        allVectors.push(e.values);
      }
    }

    return allVectors;
  } catch (err) {
    console.warn('Embedding generation failed, continuing with lexical/skeleton dedup:', err);
    return null;
  }
}

/**
 * Multi-layer duplicate detection:
 * 1. Exact canonical fingerprint match
 * 2. Numeric-skeleton clone match (flags number-swapped template duplicates)
 * 3. Lexical bigram Jaccard (>= 0.65)
 * 4. Lexical token cosine similarity (>= 0.80)
 * 5. Dense semantic embedding cosine similarity (>= 0.89)
 */
export function checkQuestionDuplicate(
  candidate: {
    fingerprint: string;
    numericSkeleton: string;
    tokens: string[];
    embedding?: number[];
  },
  existingRecords: DedupReferenceRecord[]
): DedupMatchResult {
  const BIGRAM_THRESHOLD = 0.65;
  const TOKEN_COSINE_THRESHOLD = 0.80;
  const SKELETON_THRESHOLD = 0.90;
  const EMBEDDING_THRESHOLD = 0.89;

  const candBigrams = getBigrams(candidate.tokens);
  const candSkelTokens = extractSemanticTokens(candidate.numericSkeleton.replace(/#/g, ' NUM '));
  const hasRealNumbers = candidate.numericSkeleton.includes('#');

  for (const ref of existingRecords) {
    // 1. Exact fingerprint
    if (ref.fingerprint === candidate.fingerprint) {
      return { isDuplicate: true, reason: 'exact', similarity: 1, matchedId: ref.id };
    }

    // 2. Template / numeric-swap clone
    if (hasRealNumbers && ref.numericSkeleton === candidate.numericSkeleton && candSkelTokens.length >= 5) {
      return { isDuplicate: true, reason: 'skeleton', similarity: 0.99, matchedId: ref.id };
    }
    if (hasRealNumbers && ref.numericSkeleton.includes('#') && candSkelTokens.length >= 6) {
      const refSkelTokens = extractSemanticTokens(ref.numericSkeleton.replace(/#/g, ' NUM '));
      const skelSim = tokenCosineSimilarity(candSkelTokens, refSkelTokens);
      if (skelSim >= SKELETON_THRESHOLD) {
        return { isDuplicate: true, reason: 'skeleton', similarity: skelSim, matchedId: ref.id };
      }
    }

    // 3. Semantic embedding cosine similarity (strongest paraphrase check)
    if (candidate.embedding && ref.embedding && candidate.embedding.length === ref.embedding.length) {
      const embSim = vectorCosineSimilarity(candidate.embedding, ref.embedding);
      if (embSim >= EMBEDDING_THRESHOLD) {
        return { isDuplicate: true, reason: 'semantic_embedding', similarity: embSim, matchedId: ref.id };
      }
    }

    // 4. Lexical bigram Jaccard
    const refBigrams = getBigrams(ref.tokens);
    const bigramSim = jaccardSetSimilarity(candBigrams, refBigrams);
    if (bigramSim >= BIGRAM_THRESHOLD) {
      return { isDuplicate: true, reason: 'lexical_bigram', similarity: bigramSim, matchedId: ref.id };
    }

    // 5. Lexical token cosine similarity
    const tokSim = tokenCosineSimilarity(candidate.tokens, ref.tokens);
    if (tokSim >= TOKEN_COSINE_THRESHOLD) {
      return { isDuplicate: true, reason: 'lexical_cosine', similarity: tokSim, matchedId: ref.id };
    }
  }

  return { isDuplicate: false, similarity: 0 };
}

/**
 * Validates and normalizes a raw AI-generated GATE CS/IT question.
 * Returns { valid: true, question } or { valid: false, reason }.
 */
export function validateGateQuestion(
  raw: any,
  expectedSubjectCode: string,
  expectedSubjectName: string,
  expectedType?: GateQuestionType
): { valid: true; question: CandidateGateQuestion } | { valid: false; reason: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, reason: 'Empty or non-object question' };
  }

  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  if (text.length < 20) {
    return { valid: false, reason: 'Question stem too short (< 20 chars)' };
  }

  if (/\b(lorem ipsum|todo|question text here|insert question|sample question)\b/i.test(text)) {
    return { valid: false, reason: 'Contains placeholder text' };
  }

  const rawType = typeof raw.questionType === 'string' ? raw.questionType.trim().toUpperCase() : '';
  const questionType: GateQuestionType =
    rawType === 'NAT' ? 'NAT' : rawType === 'MCQ' ? 'MCQ' : expectedType || 'MCQ';

  if (expectedType && questionType !== expectedType) {
    return { valid: false, reason: `Expected ${expectedType} but got ${questionType}` };
  }

  const rawDiff = typeof raw.difficulty === 'string' ? raw.difficulty.trim().toLowerCase() : 'medium';
  const difficulty: GateDifficulty =
    rawDiff === 'easy' || rawDiff === 'medium' || rawDiff === 'hard' ? rawDiff : 'medium';

  const explanation = typeof raw.explanation === 'string' ? raw.explanation.trim() : '';
  if (explanation.length < 35) {
    return { valid: false, reason: 'Explanation too short or missing (< 35 chars)' };
  }

  // Reject AI self-correction / thinking-out-loud artifacts or raw unicode escapes
  if (/\b(wait,\s*let'?s|let me re-?evaluate|let'?s re-?evaluate|oops|i made a mistake|assuming no other|actually,\s*let'?s)\b/i.test(explanation)) {
    return { valid: false, reason: 'Explanation contains AI self-contradiction / thinking-out-loud text' };
  }
  if (/\\u[0-9a-fA-F]{4}/.test(text) || /\\u[0-9a-fA-F]{4}/.test(explanation)) {
    return { valid: false, reason: 'Contains raw literal \\uXXXX escape sequence' };
  }

  const topic = typeof raw.topic === 'string' && raw.topic.trim().length > 1
    ? raw.topic.trim().slice(0, 120)
    : expectedSubjectName;

  if (questionType === 'MCQ') {
    if (!Array.isArray(raw.options) || raw.options.length < 4) {
      return { valid: false, reason: 'MCQ must have exactly 4 options' };
    }
    const cleanOptions = raw.options.slice(0, 4).map((o: any, idx: number) => {
      const s = String(o || '').trim().replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
      const label = String.fromCharCode(65 + idx);
      return s ? `${label}. ${s}` : '';
    });

    if (cleanOptions.some((o: string) => o.length <= 3)) {
      return { valid: false, reason: 'MCQ has an empty option' };
    }

    const strippedLower = cleanOptions.map((o: string) => o.replace(/^[A-D]\.\s*/, '').toLowerCase());
    if (new Set(strippedLower).size < 4) {
      return { valid: false, reason: 'MCQ has duplicate options' };
    }

    const ans = String(raw.correctAnswer || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
    if (!['A', 'B', 'C', 'D'].includes(ans)) {
      return { valid: false, reason: `Invalid MCQ correctAnswer: ${raw.correctAnswer}` };
    }

    return {
      valid: true,
      question: {
        subjectCode: expectedSubjectCode,
        subjectName: expectedSubjectName,
        topic,
        questionType: 'MCQ',
        difficulty,
        text,
        options: cleanOptions,
        correctAnswer: ans,
        explanation,
        treMusicRelevant: Boolean(raw.treMusicRelevant),
        marks: difficulty === 'hard' ? 2 : 1,
      },
    };
  }

  // NAT validation
  const rawAnsStr = String(raw.correctAnswer ?? '').trim().replace(/,/g, '');
  const numericVal = Number(rawAnsStr);
  if (rawAnsStr === '' || !Number.isFinite(numericVal)) {
    return { valid: false, reason: `Invalid NAT numeric correctAnswer: ${raw.correctAnswer}` };
  }

  // Determine tight tolerance range
  const tolerance = Number.isInteger(numericVal)
    ? 0.01
    : Math.max(0.01, Math.abs(numericVal) * 0.01);

  const minRange =
    typeof raw.natRange?.min === 'number' && Number.isFinite(raw.natRange.min) && raw.natRange.min <= numericVal
      ? raw.natRange.min
      : Number((numericVal - tolerance).toFixed(4));
  const maxRange =
    typeof raw.natRange?.max === 'number' && Number.isFinite(raw.natRange.max) && raw.natRange.max >= numericVal
      ? raw.natRange.max
      : Number((numericVal + tolerance).toFixed(4));

  return {
    valid: true,
    question: {
      subjectCode: expectedSubjectCode,
      subjectName: expectedSubjectName,
      topic,
      questionType: 'NAT',
      difficulty,
      text,
      options: [],
      correctAnswer: Number.isInteger(numericVal) ? String(numericVal) : String(Number(numericVal.toFixed(4))),
      natRange: { min: minRange, max: maxRange },
      explanation,
      treMusicRelevant: Boolean(raw.treMusicRelevant),
      marks: difficulty === 'easy' ? 1 : 2,
    },
  };
}
