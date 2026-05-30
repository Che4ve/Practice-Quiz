import type { RoomStateDto } from "@quiz/shared";
import type { GameSessionRepository } from "../domain/game-session-repository";
import { loadSession } from "./load-session";

export interface JoinRoomInput {
  nickname: string;
  playerId: string;
  roomCode: string;
}

export class JoinRoomUseCase {
  constructor(private readonly sessions: GameSessionRepository) {}

  async execute(input: JoinRoomInput): Promise<RoomStateDto> {
    const session = await loadSession(this.sessions, input.roomCode);
    const state = session.joinPlayer({
      id: input.playerId,
      nickname: input.nickname,
    });
    await this.sessions.save(session);

    return state;
  }
}
