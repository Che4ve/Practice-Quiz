import { randomUUID } from "node:crypto";
import type { CreateQuizRequestDto, QuizDto } from "@quiz/shared";
import { Quiz } from "../domain/quiz";
import type { QuizRepository } from "../domain/quiz-repository";

export class CreateQuizUseCase {
  constructor(private readonly quizzes: QuizRepository) {}

  async execute(hostId: string, input: CreateQuizRequestDto): Promise<QuizDto> {
    const quiz = Quiz.createNew({
      ...input,
      hostId,
      id: randomUUID(),
    });

    return (await this.quizzes.save(quiz)).toDto();
  }
}
