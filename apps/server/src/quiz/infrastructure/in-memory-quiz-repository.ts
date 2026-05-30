import type { Quiz } from "../domain/quiz";
import type { QuizRepository } from "../domain/quiz-repository";

export class InMemoryQuizRepository implements QuizRepository {
  private readonly quizzes = new Map<string, Quiz>();

  async delete(id: string): Promise<void> {
    this.quizzes.delete(id);
  }

  async findByHostId(hostId: string): Promise<Quiz[]> {
    return [...this.quizzes.values()].filter((quiz) => quiz.hostId === hostId);
  }

  async findById(id: string): Promise<Quiz | null> {
    return this.quizzes.get(id) ?? null;
  }

  async save(quiz: Quiz): Promise<Quiz> {
    this.quizzes.set(quiz.id, quiz);

    return quiz;
  }
}
