import type { GameStatus, LeaderboardDto, PlayerDto } from "@quiz/shared";

export interface PersistedAnswerResult {
  isCorrect: boolean;
  optionId: string;
  playerId: string;
  questionId: string;
  scoreAwarded: number;
  submittedAtMs: number;
}

export interface GameSessionResultSnapshot {
  answers: PersistedAnswerResult[];
  leaderboard: LeaderboardDto;
  players: PlayerDto[];
  quizId: string;
  roomCode: string;
  status: GameStatus.FINISHED;
}

export interface GameSessionResultRepository {
  save(result: GameSessionResultSnapshot): Promise<void>;
}
