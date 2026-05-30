import type { SubmitAnswerResult } from "../domain/game-session";
import type { GameSessionRepository } from "../domain/game-session-repository";
import { loadSession } from "./load-session";

export interface SubmitAnswerUseCaseInput {
  optionId: string;
  playerId: string;
  questionId: string;
  roomCode: string;
  submittedAtMs?: number;
}

export class SubmitAnswerUseCase {
  constructor(private readonly sessions: GameSessionRepository) {}

  async execute(input: SubmitAnswerUseCaseInput): Promise<SubmitAnswerResult> {
    const session = await loadSession(this.sessions, input.roomCode);
    const result = session.submitAnswer({
      optionId: input.optionId,
      playerId: input.playerId,
      questionId: input.questionId,
      submittedAtMs: input.submittedAtMs ?? Date.now(),
    });
    await this.sessions.save(session);

    return result;
  }
}
