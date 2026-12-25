import { GateQuestionType } from '@/lib/types';

/**
 * Shared evaluation helper for both official GATE Daily Quiz submissions and Practice Mode.
 * Supports MCQ ('A'|'B'|'C'|'D') and NAT (numeric value checked against natRange or ±0.01 tolerance).
 */
export function evaluateGateAnswer(params: {
  questionType: GateQuestionType;
  selectedAnswer: string | null | undefined;
  correctAnswer: string;
  natRange?: { min?: number; max?: number } | null;
}): { isAttempted: boolean; isCorrect: boolean; normalizedSelected: string } {
  const raw = (params.selectedAnswer ?? '').toString().trim();
  if (!raw || raw === '—') {
    return { isAttempted: false, isCorrect: false, normalizedSelected: '' };
  }

  if (params.questionType === 'MCQ') {
    const normalizedSelected = raw.toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
    const normalizedCorrect = (params.correctAnswer || '').toString().trim().toUpperCase().slice(0, 1);
    if (!normalizedSelected) {
      return { isAttempted: false, isCorrect: false, normalizedSelected: '' };
    }
    return {
      isAttempted: true,
      isCorrect: normalizedSelected === normalizedCorrect,
      normalizedSelected,
    };
  }

  // NAT evaluation
  const cleaned = raw.replace(/,/g, '');
  const userNum = Number(cleaned);
  if (!Number.isFinite(userNum)) {
    return { isAttempted: true, isCorrect: false, normalizedSelected: raw };
  }

  const correctNum = Number((params.correctAnswer || '').toString().trim().replace(/,/g, ''));
  if (!Number.isFinite(correctNum)) {
    return { isAttempted: true, isCorrect: false, normalizedSelected: cleaned };
  }

  const min =
    typeof params.natRange?.min === 'number' && Number.isFinite(params.natRange.min)
      ? params.natRange.min
      : correctNum - 0.01;
  const max =
    typeof params.natRange?.max === 'number' && Number.isFinite(params.natRange.max)
      ? params.natRange.max
      : correctNum + 0.01;

  const isCorrect = userNum >= min && userNum <= max;
  return {
    isAttempted: true,
    isCorrect,
    normalizedSelected: cleaned,
  };
}
