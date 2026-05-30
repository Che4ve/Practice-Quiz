import type { QuestionShowDto, RoomStateDto } from "@quiz/shared";
import type { GameSessionRepository } from "../domain/game-session-repository";
import { loadHostedSession } from "./load-session";

export interface StartQuizInput {
  hostId: string;
  nowMs?: number;
  roomCode: string;
}

export interface StartQuizResult {
  question: QuestionShowDto;
  roomState: RoomStateDto;
}

export class StartQuizUseCase {
  constructor(private readonly sessions: GameSessionRepository) {}

  async execute(input: StartQuizInput): Promise<StartQuizResult> {
    const session = await loadHostedSession(this.sessions, input.hostId, input.roomCode);
    const question = session.start(input.nowMs ?? Date.now());
    await this.sessions.save(session);

    return {
      question,
      roomState: session.getRoomState(),
    };
  }
}
