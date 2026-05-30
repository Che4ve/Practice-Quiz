import type { QuizDto } from "@quiz/shared";
import type { QuizRepository } from "../domain/quiz-repository";

export class ListQuizzesUseCase {
  constructor(private readonly quizzes: QuizRepository) {}

  async execute(hostId: string): Promise<QuizDto[]> {
    const quizzes = await this.quizzes.findByHostId(hostId);

    return quizzes.map((quiz) => quiz.toDto());
  }
}
