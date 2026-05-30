import { User } from "../domain/user";
import type { UserRepository } from "../domain/user-repository";

export class InMemoryUserRepository implements UserRepository {
  private readonly usersByEmail = new Map<string, User>();
  private readonly usersById = new Map<string, User>();

  async create(user: User): Promise<User> {
    if (this.usersByEmail.has(user.email)) {
      throw new Error("Email already registered");
    }

    this.usersByEmail.set(user.email, user);
    this.usersById.set(user.id, user);

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersByEmail.get(User.normalizeEmail(email)) ?? null;
  }

  async findById(id: string): Promise<User | null> {
    return this.usersById.get(id) ?? null;
  }
}
