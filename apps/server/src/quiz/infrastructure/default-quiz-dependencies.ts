import { CreateQuizUseCase } from "../application/create-quiz";
import { DeleteQuizUseCase } from "../application/delete-quiz";
import { GetQuizUseCase } from "../application/get-quiz";
import { ListQuizzesUseCase } from "../application/list-quizzes";
import { UpdateQuizUseCase } from "../application/update-quiz";
import type { QuizRepository } from "../domain/quiz-repository";
import { InMemoryQuizRepository } from "./in-memory-quiz-repository";

export function createDefaultQuizDependencies(
  quizzes: QuizRepository = new InMemoryQuizRepository(),
) {
  return {
    createQuiz: new CreateQuizUseCase(quizzes),
    deleteQuiz: new DeleteQuizUseCase(quizzes),
    getQuiz: new GetQuizUseCase(quizzes),
    listQuizzes: new ListQuizzesUseCase(quizzes),
    quizzes,
    updateQuiz: new UpdateQuizUseCase(quizzes),
  };
}
