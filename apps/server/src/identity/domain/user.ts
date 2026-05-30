import type { AuthUserDto } from "@quiz/shared";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export interface ExistingUserProps {
  email: string;
  id: string;
  passwordHash: string;
}

export interface NewUserProps extends ExistingUserProps {
  password: string;
}

export class User {
  private constructor(
    public readonly id: string,
    public readonly email: string,
    public readonly passwordHash: string,
  ) {}

  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  static create(props: ExistingUserProps): User {
    const email = User.normalizeEmail(props.email);
    if (!EMAIL_PATTERN.test(email)) {
      throw new Error("Invalid email");
    }
    if (props.passwordHash.length === 0) {
      throw new Error("Password hash is required");
    }

    return new User(props.id, email, props.passwordHash);
  }

  static createNew(props: NewUserProps): User {
    if (props.password.length < MIN_PASSWORD_LENGTH) {
      throw new Error("Password must be at least 8 characters");
    }

    return User.create(props);
  }

  toDto(): AuthUserDto {
    return {
      email: this.email,
      id: this.id,
    };
  }
}
