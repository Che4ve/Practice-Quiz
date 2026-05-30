import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  GameSessionResultRepository,
  GameSessionResultSnapshot,
} from "../domain/game-session-result-repository";

export class PrismaGameSessionResultRepository implements GameSessionResultRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(result: GameSessionResultSnapshot): Promise<void> {
    const finishedAt = new Date();
    const jsonResult = result as unknown as Prisma.InputJsonValue;

    await this.prisma.gameSession.upsert({
      create: {
        finishedAt,
        id: randomUUID(),
        players: {
          create: result.players.map((player) => ({
            id: randomUUID(),
            nickname: player.nickname,
            playerId: player.id,
            score: player.score,
          })),
        },
        quizId: result.quizId,
        results: jsonResult,
        roomCode: result.roomCode,
        status: result.status,
        answers: {
          create: result.answers.map((answer) => ({
            id: randomUUID(),
            isCorrect: answer.isCorrect,
            optionId: answer.optionId,
            playerId: answer.playerId,
            questionId: answer.questionId,
            scoreAwarded: answer.scoreAwarded,
            submittedAt: new Date(answer.submittedAtMs),
          })),
        },
      },
      update: {
        finishedAt,
        players: {
          create: result.players.map((player) => ({
            id: randomUUID(),
            nickname: player.nickname,
            playerId: player.id,
            score: player.score,
          })),
          deleteMany: {},
        },
        results: jsonResult,
        status: result.status,
        answers: {
          create: result.answers.map((answer) => ({
            id: randomUUID(),
            isCorrect: answer.isCorrect,
            optionId: answer.optionId,
            playerId: answer.playerId,
            questionId: answer.questionId,
            scoreAwarded: answer.scoreAwarded,
            submittedAt: new Date(answer.submittedAtMs),
          })),
          deleteMany: {},
        },
      },
      where: {
        roomCode: result.roomCode,
      },
    });
  }
}
