import type { GameSession } from "../domain/game-session";
import type { GameSessionRepository } from "../domain/game-session-repository";

export async function loadSession(
  sessions: GameSessionRepository,
  roomCode: string,
): Promise<GameSession> {
  const session = await sessions.findByRoomCode(roomCode);
  if (!session) {
    throw new Error("Room not found");
  }

  return session;
}

export async function loadHostedSession(
  sessions: GameSessionRepository,
  hostId: string,
  roomCode: string,
): Promise<GameSession> {
  const session = await loadSession(sessions, roomCode);
  if (session.hostId !== hostId) {
    throw new Error("Room not found");
  }

  return session;
}
