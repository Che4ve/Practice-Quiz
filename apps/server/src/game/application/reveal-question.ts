import type { LeaderboardDto, QuestionRevealDto, RoomStateDto } from "@quiz/shared";
import type { GameSessionRepository } from "../domain/game-session-repository";
import { loadSession } from "./load-session";

export interface RevealQuestionInput {
  nowMs?: number;
  roomCode: string;
}

export interface RevealQuestionResult {
  leaderboard: LeaderboardDto;
  reveal: QuestionRevealDto;
  roomState: RoomStateDto;
}

export class RevealQuestionUseCase {
  constructor(private readonly sessions: GameSessionRepository) {}

  async execute(input: RevealQuestionInput): Promise<RevealQuestionResult> {
    const session = await loadSession(this.sessions, input.roomCode);
    const reveal = session.revealCurrentQuestion(input.nowMs ?? Date.now());
    const leaderboard = session.showLeaderboard();
    await this.sessions.save(session);

    return {
      leaderboard,
      reveal,
      roomState: session.getRoomState(),
    };
  }
}
