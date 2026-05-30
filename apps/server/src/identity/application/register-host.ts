import { randomUUID } from "node:crypto";
import type { AuthResponseDto, RegisterHostRequestDto } from "@quiz/shared";
import type { PasswordHasher } from "../domain/password-hasher";
import type { TokenService } from "../domain/token-service";
import { User } from "../domain/user";
import type { UserRepository } from "../domain/user-repository";

export class RegisterHostUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async execute(input: RegisterHostRequestDto): Promise<AuthResponseDto> {
    const email = User.normalizeEmail(input.email);
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new Error("Email already registered");
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = User.createNew({
      email,
      id: randomUUID(),
      password: input.password,
      passwordHash,
    });
    const saved = await this.users.create(user);

    return {
      accessToken: this.tokenService.issue({
        email: saved.email,
        userId: saved.id,
      }),
      user: saved.toDto(),
    };
  }
}
