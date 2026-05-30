import type { GameFinishedDto, QuestionShowDto, RoomStateDto } from "@quiz/shared";
import type { GameSessionRepository } from "../domain/game-session-repository";
import { loadHostedSession } from "./load-session";

export interface NextQuestionInput {
  hostId: string;
  nowMs?: number;
  roomCode: string;
}

export type NextQuestionResult =
  | {
      kind: "question";
      question: QuestionShowDto;
      roomState: RoomStateDto;
    }
  | {
      finished: GameFinishedDto;
      kind: "finished";
      roomState: RoomStateDto;
    };

export class NextQuestionUseCase {
  constructor(private readonly sessions: GameSessionRepository) {}

  async execute(input: NextQuestionInput): Promise<NextQuestionResult> {
    const session = await loadHostedSession(this.sessions, input.hostId, input.roomCode);
    const next = session.nextQuestion(input.nowMs ?? Date.now());
    await this.sessions.save(session);

    if ("leaderboard" in next) {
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
}
