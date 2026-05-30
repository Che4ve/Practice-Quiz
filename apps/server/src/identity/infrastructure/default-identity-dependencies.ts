import { LoginHostUseCase } from "../application/login-host";
import { RegisterHostUseCase } from "../application/register-host";
import type { UserRepository } from "../domain/user-repository";
import { BcryptPasswordHasher } from "./bcrypt-password-hasher";
import { HmacJwtTokenService } from "./hmac-jwt-token-service";
import { InMemoryUserRepository } from "./in-memory-user-repository";

export function createDefaultIdentityDependencies(
  users: UserRepository = new InMemoryUserRepository(),
) {
  const passwordHasher = new BcryptPasswordHasher();
  const tokenService = new HmacJwtTokenService(process.env.JWT_SECRET ?? "dev-secret");

  return {
    loginHost: new LoginHostUseCase(users, passwordHasher, tokenService),
    passwordHasher,
    registerHost: new RegisterHostUseCase(users, passwordHasher, tokenService),
    tokenService,
    users,
  };
}
