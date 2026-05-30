import type { LoginHostRequestDto, RegisterHostRequestDto } from "@quiz/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { LoginHostUseCase } from "../application/login-host";
import type { RegisterHostUseCase } from "../application/register-host";
import type { TokenService } from "../domain/token-service";
import type { UserRepository } from "../domain/user-repository";
import { type AuthenticatedRequest, makeAuthMiddleware } from "./auth-middleware";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

export interface IdentityRouteDependencies {
  loginHost: LoginHostUseCase;
  registerHost: RegisterHostUseCase;
  tokenService: TokenService;
  users: UserRepository;
}

export function registerIdentityRoutes(
  app: FastifyInstance,
  dependencies: IdentityRouteDependencies,
): void {
  app.post("/auth/register", async (request, reply) => {
    const payload = credentialsSchema.parse(request.body) satisfies RegisterHostRequestDto;

    try {
      const result = await dependencies.registerHost.execute(payload);
      return reply.code(201).send(result);
    } catch (error) {
      return sendIdentityError(reply, error);
    }
  });

  app.post("/auth/login", async (request, reply) => {
    const payload = credentialsSchema.parse(request.body) satisfies LoginHostRequestDto;

    try {
      const result = await dependencies.loginHost.execute(payload);
      return reply.code(200).send(result);
    } catch (error) {
      return sendIdentityError(reply, error);
    }
  });

  app.get(
    "/auth/me",
    {
      preHandler: makeAuthMiddleware(dependencies.tokenService, dependencies.users),
    },
    async (request) => {
      return (request as AuthenticatedRequest).hostUser;
    },
  );
}

function sendIdentityError(reply: FastifyReply, error: unknown) {
  const message = error instanceof Error ? error.message : "Identity error";
  if (message === "Email already registered") {
    return reply.code(409).send({
      code: "EMAIL_ALREADY_REGISTERED",
      message,
    });
  }

  if (message === "Invalid email or password") {
    return reply.code(401).send({
      code: "INVALID_CREDENTIALS",
      message,
    });
  }

  return reply.code(400).send({
    code: "INVALID_IDENTITY_REQUEST",
    message,
  });
}
