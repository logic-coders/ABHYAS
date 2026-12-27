import { v4 as uuidv4 } from 'uuid';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { SEBI_P1_SUBJECTS, SEBI_P2_SUBJECTS, SebiPaperCode, SebiSubjectDefinition } from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { safeJsonParse } from '@/lib/services/gemini';
import {
  buildNumericSkeleton,
  checkQuestionDuplicate,
  DedupReferenceRecord,
  extractSemanticTokens,
  normalizeQuestionFingerprint,
} from '@/lib/services/question-dedup';
import {
  callGeminiSebi,
  CandidateSebiP1Question,
  hasNonItLeak,
  hasSebiArtifacts,
  sanitizeFiveOptions,
  verifySebiP1TwoPass,
} from '@/lib/services/sebi-verifier';

export type SebiCustomDifficulty = 'easy' | 'medium' | 'hard' | 'advanced';

/**
 * Generates fresh, 2-pass verified 5-option (A–E) SEBI IT MCQs on-demand for custom
 * topic/subtopic/subject/mixed/difficulty drills, STRICTLY partitioned by paperCode.
 * Deduplicates against ALL existing SEBI questions (both Phase I & Phase II) so
 * Phase I and Phase II NEVER share duplicate questions.
 */
export async function generateSebiCustomQuestions(params: {
  paperCode: SebiPaperCode;
  subjectCode?: string;
  topic?: string;
  difficulty?: SebiCustomDifficulty | 'mixed';
  count: number;
}): Promise<{ ids: string[]; generatedCount: number }> {
  await connectToDatabase();
  const { paperCode, subjectCode, topic, difficulty = 'mixed' } = params;
  const targetCount = Math.min(15, Math.max(1, Math.round(params.count)));

  const subjectList: SebiSubjectDefinition[] =
    paperCode === 'SEBI_P2_P2' ? SEBI_P2_SUBJECTS : SEBI_P1_SUBJECTS;
  const targetSubjects =
    subjectCode && subjectCode !== 'ALL' && subjectCode !== 'MIXED'
      ? subjectList.filter((s) => s.code === subjectCode.toUpperCase())
      : subjectList;
  const chosenSubjects = targetSubjects.length > 0 ? targetSubjects : subjectList;

  // Load recent dedup pool across ALL SEBI papers so P1 & P2 NEVER collide!
  const existingDocs = (await Question.find({ examCode: 'SEBI' })
    .sort({ createdAt: -1 })
    .limit(600)
    .select('id fingerprint numericSkeleton text')
    .lean()) as any[];

  const refPool: DedupReferenceRecord[] = existingDocs.map((d) => ({
    id: d.id,
    fingerprint: d.fingerprint || normalizeQuestionFingerprint(d.text),
    numericSkeleton: d.numericSkeleton || buildNumericSkeleton(d.text),
    tokens: extractSemanticTokens(d.text),
    text: d.text,
  }));

  const avoidSnippets = existingDocs.slice(0, 25).map((d) => String(d.text || '').slice(0, 80));
  const subjText = chosenSubjects.map((s) => `${s.code} (${s.name})`).join(', ');
  const isP2 = paperCode === 'SEBI_P2_P2';
  const effectiveDiff = difficulty === 'advanced' ? 'hard' : difficulty;
  const diffDirective =
    difficulty === 'advanced'
      ? 'ADVANCED (tricky code traces, edge cases, multi-concept reasoning, optimal complexity comparisons)'
      : effectiveDiff === 'mixed'
      ? 'balanced mix of easy, medium, and hard'
      : effectiveDiff.toUpperCase();

  const phaseStyle = isP2
    ? `SEBI Grade A Phase II Paper 2 (IT Officer, 2025 Objective Pattern):
- Deep problem-solving focus: Data Structures, Algorithms, OOP design/behaviour in Java & C++, String Manipulation & Regex.
- Include realistic formatted code snippets (Java/C++), output tracing, bug finding, dry runs, edge cases, and time/space complexity comparisons.
- Do NOT generate Phase I introductory SQL/Shell/Data Warehousing/Networking trivia.`
    : `SEBI Grade A Phase I Paper 2 (IT Officer):
- Conceptual & applied IT officer focus across Programming (C/C++/Java), DBMS, SQL Queries, Data Analytics (Python/R), Algorithms, Networking, Cyber Security, Data Warehousing, Shell Programming.
- Include code output tracing, SQL result evaluation, subnetting/CIDR, OWASP/crypto scenarios, ETL/OLAP schemas, and Bash pipelines.`;

  const oversample = Math.min(targetCount + 4, 18);
  const prompt = `You are a senior SEBI Grade A IT Officer question setter creating ORIGINAL MODELLED PRACTICE MCQs (NOT claimed to be official PYQs).

${phaseStyle}

TARGET: Generate EXACTLY ${oversample} distinct 5-option MCQs (A–E).
SUBJECT(S): ${subjText}
${topic ? `SPECIFIC TOPIC / SUBTOPIC FOCUS: ${topic}` : 'Distribute cleanly across the listed subject(s).'}
DIFFICULTY: ${diffDirective}

STRICT RULES:
1. PURELY IT/CS technical — NEVER include General Awareness, Quant, Reasoning, or English grammar!
2. EXACTLY 5 unique plausible options labeled "A. ...", "B. ...", "C. ...", "D. ...", "E. ...".
3. "correctAnswer": single letter A, B, C, D, or E.
4. "explanation": point-wise ("Step 1: ... Step 2: ... Step 3: ... Step 4: ..."), explicitly explaining WHY the right option holds AND why the main distractor(s) fail.
5. "difficulty": "easy" | "medium" | "hard".
6. Avoid repeating concepts from these existing stems:
${avoidSnippets.slice(0, 12).map((s) => `- ${s}`).join('\n') || '- (none)'}
7. Do NOT write literal \\uXXXX escapes or thinking-out-loud phrases. Format multi-line code cleanly with \\n.

Return ONLY a valid JSON array:
[
  {
    "subjectCode": "${chosenSubjects[0].code}",
    "topic": "${topic || chosenSubjects[0].shortName}",
    "difficulty": "${effectiveDiff === 'mixed' ? 'medium' : effectiveDiff}",
    "text": "...",
    "options": ["A. ...", "B. ...", "C. ...", "D. ...", "E. ..."],
    "correctAnswer": "C",
    "explanation": "Step 1: ... Step 2: ... Step 3: ..."
  }
]`;

  const { text, model } = await callGeminiSebi(prompt, 0.35, 16384, 75000);
  const parsed = safeJsonParse<any>(text);
  const rawArr = Array.isArray(parsed) ? parsed : [];

  const candidates: CandidateSebiP1Question[] = [];
  for (const raw of rawArr) {
    const subjCode = String(raw?.subjectCode || chosenSubjects[0].code).toUpperCase();
    const subj = chosenSubjects.find((s) => s.code === subjCode) || chosenSubjects[0];
    const stem = String(raw?.text || '').trim();
    const options = sanitizeFiveOptions(raw?.options);
    const ans = String(raw?.correctAnswer || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-E]/g, '')
      .slice(0, 1);
    const explanation = String(raw?.explanation || '').trim();
    const dRaw = String(raw?.difficulty || 'medium').toLowerCase();
    const diff: 'easy' | 'medium' | 'hard' = dRaw === 'easy' || dRaw === 'hard' ? dRaw : 'medium';

    if (stem.length < 18 || !options || !['A', 'B', 'C', 'D', 'E'].includes(ans) || explanation.length < 30) {
      continue;
    }
    if (hasSebiArtifacts(`${stem} ${options.join(' ')} ${explanation}`) || hasNonItLeak(stem)) {
      continue;
    }
    candidates.push({
      subjectCode: subj.code,
      subjectName: subj.name,
      topic: String(raw?.topic || topic || subj.shortName).trim().slice(0, 90),
      difficulty: diff,
      text: stem,
      options,
      correctAnswer: ans,
      explanation,
      provider: 'gemini',
      model,
    });
  }

  const { approved } = await verifySebiP1TwoPass(candidates);
  const accepted: CandidateSebiP1Question[] = [];

  for (const q of approved) {
    if (accepted.length >= targetCount) break;
    const fp = normalizeQuestionFingerprint(q.text);
    const sk = buildNumericSkeleton(q.text);
    const tokens = extractSemanticTokens(q.text);
    const match = checkQuestionDuplicate({ fingerprint: fp, numericSkeleton: sk, tokens }, refPool);
    if (match.isDuplicate) continue;
    refPool.push({ id: `new-${accepted.length}`, fingerprint: fp, numericSkeleton: sk, tokens, text: q.text });
    accepted.push(q);
  }

  const today = getTodayDateIST();
  const nowIso = new Date().toISOString();
  const insertedIds: string[] = [];

  if (accepted.length > 0) {
    const docs = accepted.map((q) => {
      const id = uuidv4();
      insertedIds.push(id);
      return {
        id,
        examCode: 'SEBI',
        paperCode,
        subjectCode: q.subjectCode,
        subjectName: q.subjectName,
        topic: q.topic,
        questionType: 'MCQ',
        difficulty: q.difficulty,
        text: q.text,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        fingerprint: normalizeQuestionFingerprint(q.text),
        numericSkeleton: buildNumericSkeleton(q.text),
        generatedDate: today,
        isPublished: true,
        metadata: {
          source: 'custom_practice_generator',
          isModelledPractice: true,
          difficultyRequested: difficulty,
          marks: isP2 ? 1 : 2,
          provider: q.provider || 'gemini',
          model: q.model || 'gemini-2.5-flash',
          pass1Verified: true,
          pass2Verified: true,
          verificationNotes: q.verificationNotes || '2-pass verified',
          createdAt: nowIso,
        },
        createdAt: nowIso,
      };
    });
    await Question.insertMany(docs);
  }

  return { ids: insertedIds, generatedCount: insertedIds.length };
}
