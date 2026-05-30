import cors from "@fastify/cors";
import Fastify from "fastify";
import { ZodError } from "zod";
import { createDefaultIdentityDependencies } from "./identity/infrastructure/default-identity-dependencies";
import {
  type IdentityRouteDependencies,
  registerIdentityRoutes,
} from "./identity/interface/routes";
import { createDefaultQuizDependencies } from "./quiz/infrastructure/default-quiz-dependencies";
import { type QuizRouteDependencies, registerQuizRoutes } from "./quiz/interface/routes";

export interface AppDependencies {
  identity?: IdentityRouteDependencies;
  quiz?: QuizRouteDependencies;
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

  registerIdentityRoutes(app, identity);
  registerQuizRoutes(app, quiz, identity);

  return app;
}
