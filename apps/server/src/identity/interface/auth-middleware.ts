import type { AuthUserDto } from "@quiz/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { TokenService } from "../domain/token-service";
import type { UserRepository } from "../domain/user-repository";

export interface AuthenticatedRequest extends FastifyRequest {
  hostUser?: AuthUserDto;
}

export function makeAuthMiddleware(tokenService: TokenService, users: UserRepository) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith("Bearer ")) {
      await reply.code(401).send({
        code: "UNAUTHORIZED",
        message: "Missing bearer token",
      });
      return;
    }

    try {
      const payload = tokenService.verify(authorization.slice("Bearer ".length));
      const user = await users.findById(payload.userId);
      if (!user) {
        throw new Error("Invalid token");
      }
      (request as AuthenticatedRequest).hostUser = user.toDto();
    } catch {
      await reply.code(401).send({
        code: "UNAUTHORIZED",
        message: "Invalid bearer token",
      });
    }
  };
}
