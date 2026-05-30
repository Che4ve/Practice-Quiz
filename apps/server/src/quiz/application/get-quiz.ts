import type { QuizDto } from "@quiz/shared";
import type { QuizRepository } from "../domain/quiz-repository";
import { loadOwnedQuiz } from "./load-owned-quiz";

export class GetQuizUseCase {
  constructor(private readonly quizzes: QuizRepository) {}

  async execute(hostId: string, quizId: string): Promise<QuizDto> {
    return (await loadOwnedQuiz(this.quizzes, hostId, quizId)).toDto();
  }
}
