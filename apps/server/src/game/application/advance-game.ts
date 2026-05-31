import {
  type GameFinishedDto,
  GameStatus,
  type LeaderboardDto,
  type QuestionRevealDto,
  type QuestionShowDto,
  type RoomStateDto,
} from "@quiz/shared";
import type { GameSessionRepository } from "../domain/game-session-repository";
import type { GameSessionResultRepository } from "../domain/game-session-result-repository";
import { loadHostedSession } from "./load-session";

export interface AdvanceGameInput {
  hostId: string;
  nowMs?: number;
  roomCode: string;
}

export type AdvanceGameResult =
  | {
      kind: "revealed";
      leaderboard: LeaderboardDto;
      reveal: QuestionRevealDto;
      roomState: RoomStateDto;
    }
  | {
      finished: GameFinishedDto;
      kind: "finished";
      roomState: RoomStateDto;
    }
  | {
      kind: "question";
      question: QuestionShowDto;
      roomState: RoomStateDto;
    };

export class AdvanceGameUseCase {
  constructor(
    private readonly sessions: GameSessionRepository,
    private readonly results?: GameSessionResultRepository,
  ) {}

  async execute(input: AdvanceGameInput): Promise<AdvanceGameResult> {
    const session = await loadHostedSession(this.sessions, input.hostId, input.roomCode);
    const nowMs = input.nowMs ?? Date.now();

    if (session.status === GameStatus.QUESTION_ACTIVE) {
      const reveal = session.revealCurrentQuestion(nowMs, { force: true });
      const leaderboard = session.showLeaderboard();
      await this.sessions.save(session);

      return {
        kind: "revealed",
        leaderboard,
        reveal,
        roomState: session.getRoomState(),
      };
    }

    if (session.status === GameStatus.QUESTION_REVEAL) {
      const reveal = session.getPendingQuestionReveal();
      const leaderboard = session.showLeaderboard();
      await this.sessions.save(session);

      return {
        kind: "revealed",
        leaderboard,
        reveal,
        roomState: session.getRoomState(),
      };
    }

    if (session.status === GameStatus.LEADERBOARD) {
      const next = session.nextQuestion(nowMs);
      await this.sessions.save(session);

      if ("leaderboard" in next) {
        await this.results?.save(session.getResultSnapshot());

        return {
          finished: next,
          kind: "finished",
          roomState: session.getRoomState(),
        };
      }

      return {
        kind: "question",
        question: next,
        roomState: session.getRoomState(),
      };
    }

    throw new Error(`Cannot advance from ${session.status}`);
  }
}
