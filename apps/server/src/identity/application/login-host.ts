import type { AuthResponseDto, LoginHostRequestDto } from "@quiz/shared";
import type { PasswordHasher } from "../domain/password-hasher";
import type { TokenService } from "../domain/token-service";
import { User } from "../domain/user";
import type { UserRepository } from "../domain/user-repository";

export class LoginHostUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async execute(input: LoginHostRequestDto): Promise<AuthResponseDto> {
    const user = await this.users.findByEmail(User.normalizeEmail(input.email));
    if (!user) {
      throw new Error("Invalid email or password");
    }

    const passwordMatches = await this.passwordHasher.verify(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new Error("Invalid email or password");
    }

    return {
      accessToken: this.tokenService.issue({
        email: user.email,
        userId: user.id,
      }),
      user: user.toDto(),
    };
  }
}
