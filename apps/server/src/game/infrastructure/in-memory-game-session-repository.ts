import type { GameSession } from "../domain/game-session";
import type { GameSessionRepository } from "../domain/game-session-repository";

export class InMemoryGameSessionRepository implements GameSessionRepository {
  private readonly sessions = new Map<string, GameSession>();

  async findByRoomCode(roomCode: string): Promise<GameSession | null> {
    return this.sessions.get(roomCode) ?? null;
  }

  async getRoomCodes(): Promise<Set<string>> {
    return new Set(this.sessions.keys());
  }

  async save(session: GameSession): Promise<GameSession> {
    this.sessions.set(session.code, session);

    return session;
  }
}
