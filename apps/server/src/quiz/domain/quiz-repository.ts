import type { Quiz } from "./quiz";

export interface QuizRepository {
  delete(id: string): Promise<void>;
  findByHostId(hostId: string): Promise<Quiz[]>;
  findById(id: string): Promise<Quiz | null>;
  save(quiz: Quiz): Promise<Quiz>;
}
