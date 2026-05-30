import type { QuizDto, UpdateQuizRequestDto } from "@quiz/shared";
import type { QuizRepository } from "../domain/quiz-repository";
import { loadOwnedQuiz } from "./load-owned-quiz";

export class UpdateQuizUseCase {
  constructor(private readonly quizzes: QuizRepository) {}

  async execute(hostId: string, quizId: string, input: UpdateQuizRequestDto): Promise<QuizDto> {
    const quiz = await loadOwnedQuiz(this.quizzes, hostId, quizId);
    const updated = quiz.update(input);

    return (await this.quizzes.save(updated)).toDto();
  }
}
