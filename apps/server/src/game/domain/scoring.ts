export interface CalculateAnswerScoreInput {
  deadlineAtMs: number;
  isCorrect: boolean;
  questionStartedAtMs: number;
  submittedAtMs: number;
}

export function calculateAnswerScore(input: CalculateAnswerScoreInput): number {
  if (!input.isCorrect || input.submittedAtMs > input.deadlineAtMs) {
    return 0;
  }

  const durationMs = input.deadlineAtMs - input.questionStartedAtMs;
  if (durationMs <= 0) {
    return 0;
  }

  const remainingMs = Math.max(0, input.deadlineAtMs - input.submittedAtMs);
  const score = 500 + Math.floor((500 * remainingMs) / durationMs);

  return Math.min(1000, score);
}
