import { describe, expect, test } from "vitest";
import { buildApp } from "../../src/app";
import { LoginHostUseCase } from "../../src/identity/application/login-host";
import { RegisterHostUseCase } from "../../src/identity/application/register-host";
import { User } from "../../src/identity/domain/user";
import { BcryptPasswordHasher } from "../../src/identity/infrastructure/bcrypt-password-hasher";
import { HmacJwtTokenService } from "../../src/identity/infrastructure/hmac-jwt-token-service";
import { InMemoryUserRepository } from "../../src/identity/infrastructure/in-memory-user-repository";

const makeIdentityDeps = () => {
  const users = new InMemoryUserRepository();
  const passwordHasher = new BcryptPasswordHasher(4);
  const tokenService = new HmacJwtTokenService("test-secret", 60);

  return {
    loginHost: new LoginHostUseCase(users, passwordHasher, tokenService),
    passwordHasher,
    registerHost: new RegisterHostUseCase(users, passwordHasher, tokenService),
    tokenService,
    users,
  };
};

describe("identity domain", () => {
  test("validates user email and password before creation", () => {
    expect(() =>
      User.create({
        email: "not-an-email",
        id: "user-1",
        passwordHash: "hashed",
      }),
    ).toThrow("Invalid email");

    expect(() =>
      User.createNew({
        email: "host@example.com",
        id: "user-1",
        password: "short",
        passwordHash: "hashed",
      }),
    ).toThrow("Password must be at least 8 characters");
  });
});

describe("password hashing", () => {
  test("hashes passwords and verifies only matching plaintext", async () => {
    const hasher = new BcryptPasswordHasher(4);
    const hash = await hasher.hash("correct-password");

    expect(hash).not.toBe("correct-password");
    await expect(hasher.verify("correct-password", hash)).resolves.toBe(true);
    await expect(hasher.verify("wrong-password", hash)).resolves.toBe(false);
  });
});

describe("jwt-lite token service", () => {
  test("issues and verifies signed access tokens", () => {
    const tokens = new HmacJwtTokenService("test-secret", 60);
    const token = tokens.issue({ email: "host@example.com", userId: "user-1" });

    expect(tokens.verify(token)).toMatchObject({
      email: "host@example.com",
      userId: "user-1",
    });
  });

  test("rejects expired tokens", () => {
    const tokens = new HmacJwtTokenService("test-secret", -1);
    const token = tokens.issue({ email: "host@example.com", userId: "user-1" });

    expect(() => tokens.verify(token)).toThrow("Token expired");
  });
});

describe("register/login use cases", () => {
  test("registers host with hashed password and lower-cased email", async () => {
    const deps = makeIdentityDeps();
    const result = await deps.registerHost.execute({
      email: "HOST@Example.com",
      password: "correct-password",
    });

    const stored = await deps.users.findByEmail("host@example.com");

    expect(result.user).toEqual({ email: "host@example.com", id: result.user.id });
    expect(result.accessToken).toEqual(expect.any(String));
    expect(stored?.passwordHash).not.toBe("correct-password");
  });

  test("rejects duplicate registration and invalid login credentials", async () => {
    const deps = makeIdentityDeps();
    await deps.registerHost.execute({
      email: "host@example.com",
      password: "correct-password",
    });

    await expect(
      deps.registerHost.execute({
        email: "host@example.com",
        password: "correct-password",
      }),
    ).rejects.toThrow("Email already registered");

    await expect(
      deps.loginHost.execute({
        email: "host@example.com",
        password: "wrong-password",
      }),
    ).rejects.toThrow("Invalid email or password");
  });
});

describe("identity routes", () => {
  test("registers, logs in, and protects /auth/me with bearer token", async () => {
    const app = buildApp({ identity: makeIdentityDeps() });

    const registerResponse = await app.inject({
      method: "POST",
      payload: {
        email: "host@example.com",
        password: "correct-password",
      },
      url: "/auth/register",
    });

    expect(registerResponse.statusCode).toBe(201);

    const loginResponse = await app.inject({
      method: "POST",
      payload: {
        email: "host@example.com",
        password: "correct-password",
      },
      url: "/auth/login",
    });
    const loginBody = loginResponse.json<{ accessToken: string }>();

    expect(loginResponse.statusCode).toBe(200);
    expect(loginBody.accessToken).toEqual(expect.any(String));

    const meResponse = await app.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`,
      },
      method: "GET",
      url: "/auth/me",
    });

    expect(meResponse.statusCode).toBe(200);
    expect(meResponse.json()).toMatchObject({
      email: "host@example.com",
    });
  });
});
