import type { QuizRepository } from "../domain/quiz-repository";
import { loadOwnedQuiz } from "./load-owned-quiz";

export class DeleteQuizUseCase {
  constructor(private readonly quizzes: QuizRepository) {}

  async execute(hostId: string, quizId: string): Promise<void> {
    await loadOwnedQuiz(this.quizzes, hostId, quizId);
    await this.quizzes.delete(quizId);
  }
}
