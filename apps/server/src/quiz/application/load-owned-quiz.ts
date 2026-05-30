import type { Quiz } from "../domain/quiz";
import type { QuizRepository } from "../domain/quiz-repository";

export async function loadOwnedQuiz(
  quizzes: QuizRepository,
  hostId: string,
  quizId: string,
): Promise<Quiz> {
  const quiz = await quizzes.findById(quizId);
  if (!quiz || quiz.hostId !== hostId) {
    throw new Error("Quiz not found");
  }

  return quiz;
}
