import cors from "@fastify/cors";
import { PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import { Server as SocketServer } from "socket.io";
import { ZodError } from "zod";
import { createDefaultGameDependencies } from "./game/infrastructure/default-game-dependencies";
import { PrismaGameSessionResultRepository } from "./game/infrastructure/prisma-game-session-result-repository";
import { type GameGatewayDependencies, registerGameGateway } from "./game/interface/socket-gateway";
import { createDefaultIdentityDependencies } from "./identity/infrastructure/default-identity-dependencies";
import { PrismaUserRepository } from "./identity/infrastructure/prisma-user-repository";
import {
  type IdentityRouteDependencies,
  registerIdentityRoutes,
} from "./identity/interface/routes";
import type { QuizRepository } from "./quiz/domain/quiz-repository";
import { createDefaultQuizDependencies } from "./quiz/infrastructure/default-quiz-dependencies";
import { PrismaQuizRepository } from "./quiz/infrastructure/prisma-quiz-repository";
import { type QuizRouteDependencies, registerQuizRoutes } from "./quiz/interface/routes";

export type QuizDependencies = QuizRouteDependencies & {
  quizzes: QuizRepository;
};

export interface AppDependencies {
  game?: GameGatewayDependencies;
  identity?: IdentityRouteDependencies;
  quiz?: QuizDependencies;
}

export function buildApp(dependencies: AppDependencies = {}) {
  const app = Fastify({
    logger: process.env.NODE_ENV !== "test",
  });

  app.register(cors, {
    origin: true,
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        message: "Invalid request payload",
      });
    }

    return reply.code(500).send({
      code: "INTERNAL_SERVER_ERROR",
      message: "Internal server error",
    });
  });

  app.get("/health", async () => ({
    ok: true,
  }));

  const prisma = process.env.DATABASE_URL ? new PrismaClient() : null;
  if (prisma) {
    app.addHook("onClose", async () => {
      await prisma.$disconnect();
    });
  }

  const users = prisma ? new PrismaUserRepository(prisma) : undefined;
  const quizzes = prisma ? new PrismaQuizRepository(prisma) : undefined;
  const results = prisma ? new PrismaGameSessionResultRepository(prisma) : undefined;
  const identity = dependencies.identity ?? createDefaultIdentityDependencies(users);
  const quiz = dependencies.quiz ?? createDefaultQuizDependencies(quizzes);
  const game = dependencies.game ?? createDefaultGameDependencies(quiz.quizzes, results);

  registerIdentityRoutes(app, identity);
  registerQuizRoutes(app, quiz, identity);
  registerGameGateway(
    new SocketServer(app.server, {
      cors: {
        origin: true,
      },
    }),
    game,
    identity,
  );

  return app;
}
