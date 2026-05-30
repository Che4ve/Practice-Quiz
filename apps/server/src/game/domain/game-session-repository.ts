import type { GameSession } from "./game-session";

export interface GameSessionRepository {
  findByRoomCode(roomCode: string): Promise<GameSession | null>;
  getRoomCodes(): Promise<Set<string>>;
  save(session: GameSession): Promise<GameSession>;
}
