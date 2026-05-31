import type { QuizRepository } from "../../quiz/domain/quiz-repository";
import { AdvanceGameUseCase } from "../application/advance-game";
import { CreateRoomUseCase } from "../application/create-room";
import { JoinRoomUseCase } from "../application/join-room";
import { NextQuestionUseCase } from "../application/next-question";
import { RevealQuestionUseCase } from "../application/reveal-question";
import { StartQuizUseCase } from "../application/start-quiz";
import { SubmitAnswerUseCase } from "../application/submit-answer";
import type { GameSessionResultRepository } from "../domain/game-session-result-repository";
import { InMemoryGameSessionRepository } from "./in-memory-game-session-repository";

export function createDefaultGameDependencies(
  quizzes: QuizRepository,
  results?: GameSessionResultRepository,
) {
  const sessions = new InMemoryGameSessionRepository();

  return {
    advanceGame: new AdvanceGameUseCase(sessions, results),
    createRoom: new CreateRoomUseCase(quizzes, sessions),
    joinRoom: new JoinRoomUseCase(sessions),
    nextQuestion: new NextQuestionUseCase(sessions, results),
    revealQuestion: new RevealQuestionUseCase(sessions),
    sessions,
    startQuiz: new StartQuizUseCase(sessions),
    submitAnswer: new SubmitAnswerUseCase(sessions),
  };
}
