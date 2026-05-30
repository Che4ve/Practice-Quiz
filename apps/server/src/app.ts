import cors from "@fastify/cors";
import Fastify from "fastify";
import { Server as SocketServer } from "socket.io";
import { ZodError } from "zod";
import { createDefaultGameDependencies } from "./game/infrastructure/default-game-dependencies";
import { type GameGatewayDependencies, registerGameGateway } from "./game/interface/socket-gateway";
import { createDefaultIdentityDependencies } from "./identity/infrastructure/default-identity-dependencies";
import {
  type IdentityRouteDependencies,
  registerIdentityRoutes,
} from "./identity/interface/routes";
import type { QuizRepository } from "./quiz/domain/quiz-repository";
import { createDefaultQuizDependencies } from "./quiz/infrastructure/default-quiz-dependencies";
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

  const identity = dependencies.identity ?? createDefaultIdentityDependencies();
  const quiz = dependencies.quiz ?? createDefaultQuizDependencies();
  const game = dependencies.game ?? createDefaultGameDependencies(quiz.quizzes);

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
