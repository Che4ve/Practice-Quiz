import type { CreateQuizRequestDto, UpdateQuizRequestDto } from "@quiz/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { TokenService } from "../../identity/domain/token-service";
import type { UserRepository } from "../../identity/domain/user-repository";
import {
  type AuthenticatedRequest,
  makeAuthMiddleware,
} from "../../identity/interface/auth-middleware";
import type { CreateQuizUseCase } from "../application/create-quiz";
import type { DeleteQuizUseCase } from "../application/delete-quiz";
import type { GetQuizUseCase } from "../application/get-quiz";
import type { ListQuizzesUseCase } from "../application/list-quizzes";
import type { UpdateQuizUseCase } from "../application/update-quiz";

const optionSchema = z.object({
  isCorrect: z.boolean(),
  text: z.string().min(1),
});

const questionSchema = z.object({
  durationSeconds: z.number().int().positive().optional(),
  options: z.array(optionSchema).min(1),
  text: z.string().min(1),
});

const createQuizSchema = z.object({
  questions: z.array(questionSchema).min(1),
  title: z.string().min(1),
});

const updateQuizSchema = z.object({
  questions: z.array(questionSchema).min(1).optional(),
  title: z.string().min(1).optional(),
});

const quizParamsSchema = z.object({
  quizId: z.string().min(1),
});

export interface QuizRouteDependencies {
  createQuiz: CreateQuizUseCase;
  deleteQuiz: DeleteQuizUseCase;
  getQuiz: GetQuizUseCase;
  listQuizzes: ListQuizzesUseCase;
  updateQuiz: UpdateQuizUseCase;
}

export interface QuizAuthDependencies {
  tokenService: TokenService;
  users: UserRepository;
}

export function registerQuizRoutes(
  app: FastifyInstance,
  dependencies: QuizRouteDependencies,
  auth: QuizAuthDependencies,
): void {
  const authenticate = makeAuthMiddleware(auth.tokenService, auth.users);

  app.get("/quizzes", { preHandler: authenticate }, async (request) => {
    return dependencies.listQuizzes.execute(requireHostId(request as AuthenticatedRequest));
  });

  app.post("/quizzes", { preHandler: authenticate }, async (request, reply) => {
    const payload = createQuizSchema.parse(request.body) satisfies CreateQuizRequestDto;
    const result = await dependencies.createQuiz.execute(
      requireHostId(request as AuthenticatedRequest),
      payload,
    );

    return reply.code(201).send(result);
  });

  app.get("/quizzes/:quizId", { preHandler: authenticate }, async (request, reply) => {
    const { quizId } = quizParamsSchema.parse(request.params);

    try {
      return await dependencies.getQuiz.execute(
        requireHostId(request as AuthenticatedRequest),
        quizId,
      );
    } catch (error) {
      return sendQuizError(reply, error);
    }
  });

  app.put("/quizzes/:quizId", { preHandler: authenticate }, async (request, reply) => {
    const { quizId } = quizParamsSchema.parse(request.params);
    const payload = updateQuizSchema.parse(request.body) satisfies UpdateQuizRequestDto;

    try {
      return await dependencies.updateQuiz.execute(
        requireHostId(request as AuthenticatedRequest),
        quizId,
        payload,
      );
    } catch (error) {
      return sendQuizError(reply, error);
    }
  });

  app.delete("/quizzes/:quizId", { preHandler: authenticate }, async (request, reply) => {
    const { quizId } = quizParamsSchema.parse(request.params);

    try {
      await dependencies.deleteQuiz.execute(requireHostId(request as AuthenticatedRequest), quizId);
      return reply.code(204).send();
    } catch (error) {
      return sendQuizError(reply, error);
    }
  });
}

function requireHostId(request: AuthenticatedRequest): string {
  if (!request.hostUser) {
    throw new Error("Missing authenticated host");
  }

  return request.hostUser.id;
}

function sendQuizError(reply: FastifyReply, error: unknown) {
  const message = error instanceof Error ? error.message : "Quiz error";
  if (message === "Quiz not found") {
    return reply.code(404).send({
      code: "QUIZ_NOT_FOUND",
      message,
    });
  }

  return reply.code(400).send({
    code: "INVALID_QUIZ_REQUEST",
    message,
  });
}
