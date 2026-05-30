import { describe, expect, test } from "vitest";
import { buildApp } from "../../src/app";
import { LoginHostUseCase } from "../../src/identity/application/login-host";
import { RegisterHostUseCase } from "../../src/identity/application/register-host";
import { BcryptPasswordHasher } from "../../src/identity/infrastructure/bcrypt-password-hasher";
import { HmacJwtTokenService } from "../../src/identity/infrastructure/hmac-jwt-token-service";
import { InMemoryUserRepository } from "../../src/identity/infrastructure/in-memory-user-repository";
import { CreateQuizUseCase } from "../../src/quiz/application/create-quiz";
import { DeleteQuizUseCase } from "../../src/quiz/application/delete-quiz";
import { GetQuizUseCase } from "../../src/quiz/application/get-quiz";
import { ListQuizzesUseCase } from "../../src/quiz/application/list-quizzes";
import { UpdateQuizUseCase } from "../../src/quiz/application/update-quiz";
import { Quiz } from "../../src/quiz/domain/quiz";
import { InMemoryQuizRepository } from "../../src/quiz/infrastructure/in-memory-quiz-repository";

const validQuizInput = {
  questions: [
    {
      options: [
        { isCorrect: true, text: "A" },
        { isCorrect: false, text: "B" },
      ],
      text: "Pick A",
    },
  ],
  title: "Demo quiz",
};

const makeQuizDeps = () => {
  const quizzes = new InMemoryQuizRepository();

  return {
    createQuiz: new CreateQuizUseCase(quizzes),
    deleteQuiz: new DeleteQuizUseCase(quizzes),
    getQuiz: new GetQuizUseCase(quizzes),
    listQuizzes: new ListQuizzesUseCase(quizzes),
    quizzes,
    updateQuiz: new UpdateQuizUseCase(quizzes),
  };
};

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

describe("quiz domain", () => {
  test("rejects a question without a correct option", () => {
    expect(() =>
      Quiz.createNew({
        hostId: "host-1",
        id: "quiz-1",
        questions: [
          {
            options: [{ isCorrect: false, text: "A" }],
            text: "Pick one",
          },
        ],
        title: "Invalid quiz",
      }),
    ).toThrow("Question must have at least one correct option");
  });

  test("defaults question duration to 20 seconds", () => {
    const quiz = Quiz.createNew({
      hostId: "host-1",
      id: "quiz-1",
      ...validQuizInput,
    });

    expect(quiz.toDto().questions[0]?.durationSeconds).toBe(20);
  });
});

describe("quiz use cases", () => {
  test("creates and lists quizzes for the owning host", async () => {
    const deps = makeQuizDeps();
    const quiz = await deps.createQuiz.execute("host-1", validQuizInput);

    await expect(deps.listQuizzes.execute("host-1")).resolves.toHaveLength(1);
    await expect(deps.getQuiz.execute("host-1", quiz.id)).resolves.toMatchObject({
      hostId: "host-1",
      title: "Demo quiz",
    });
    await expect(deps.getQuiz.execute("host-2", quiz.id)).rejects.toThrow("Quiz not found");
  });

  test("updates and deletes only the owner's quiz", async () => {
    const deps = makeQuizDeps();
    const quiz = await deps.createQuiz.execute("host-1", validQuizInput);

    await expect(
      deps.updateQuiz.execute("host-2", quiz.id, {
        title: "Not allowed",
      }),
    ).rejects.toThrow("Quiz not found");

    const updated = await deps.updateQuiz.execute("host-1", quiz.id, {
      title: "Updated",
    });

    expect(updated.title).toBe("Updated");
    await deps.deleteQuiz.execute("host-1", quiz.id);
    await expect(deps.getQuiz.execute("host-1", quiz.id)).rejects.toThrow("Quiz not found");
  });
});

describe("quiz routes", () => {
  test("protects quiz CRUD routes and scopes them to the authenticated host", async () => {
    const identity = makeIdentityDeps();
    const quiz = makeQuizDeps();
    const app = buildApp({ identity, quiz });

    const registerResponse = await app.inject({
      method: "POST",
      payload: {
        email: "host@example.com",
        password: "correct-password",
      },
      url: "/auth/register",
    });
    const { accessToken } = registerResponse.json<{ accessToken: string }>();

    const unauthorizedResponse = await app.inject({
      method: "GET",
      url: "/quizzes",
    });

    expect(unauthorizedResponse.statusCode).toBe(401);

    const createResponse = await app.inject({
      headers: {
        authorization: `Bearer ${accessToken}`,
      },
      method: "POST",
      payload: validQuizInput,
      url: "/quizzes",
    });

    expect(createResponse.statusCode).toBe(201);
    expect(createResponse.json()).toMatchObject({
      title: "Demo quiz",
    });

    const listResponse = await app.inject({
      headers: {
        authorization: `Bearer ${accessToken}`,
      },
      method: "GET",
      url: "/quizzes",
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(1);
  });
});
