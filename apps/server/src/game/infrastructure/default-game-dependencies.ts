import type { QuizRepository } from "../../quiz/domain/quiz-repository";
import { CreateRoomUseCase } from "../application/create-room";
import { JoinRoomUseCase } from "../application/join-room";
import { NextQuestionUseCase } from "../application/next-question";
import { RevealQuestionUseCase } from "../application/reveal-question";
import { StartQuizUseCase } from "../application/start-quiz";
import { SubmitAnswerUseCase } from "../application/submit-answer";
import { InMemoryGameSessionRepository } from "./in-memory-game-session-repository";

export function createDefaultGameDependencies(quizzes: QuizRepository) {
  const sessions = new InMemoryGameSessionRepository();

  return {
    createRoom: new CreateRoomUseCase(quizzes, sessions),
    joinRoom: new JoinRoomUseCase(sessions),
    nextQuestion: new NextQuestionUseCase(sessions),
    revealQuestion: new RevealQuestionUseCase(sessions),
    sessions,
    startQuiz: new StartQuizUseCase(sessions),
    submitAnswer: new SubmitAnswerUseCase(sessions),
  };
}
