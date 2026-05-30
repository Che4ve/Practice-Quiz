import type { RoomStateDto } from "@quiz/shared";
import type { QuizRepository } from "../../quiz/domain/quiz-repository";
import { GameSession } from "../domain/game-session";
import type { GameSessionRepository } from "../domain/game-session-repository";
import { generateRoomCode } from "../domain/room-code";

export interface CreateRoomInput {
  hostId: string;
  quizId: string;
}

export class CreateRoomUseCase {
  constructor(
    private readonly quizzes: QuizRepository,
    private readonly sessions: GameSessionRepository,
  ) {}

  async execute(input: CreateRoomInput): Promise<RoomStateDto> {
    const quiz = await this.quizzes.findById(input.quizId);
    if (!quiz || quiz.hostId !== input.hostId) {
      throw new Error("Quiz not found");
    }

    const session = GameSession.create({
      quiz: quiz.toDto(),
      roomCode: generateRoomCode(await this.sessions.getRoomCodes()),
    });

    return (await this.sessions.save(session)).getRoomState();
  }
}
