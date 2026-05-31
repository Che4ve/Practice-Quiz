import { GameStatus, type QuizDto } from "@quiz/shared";
import { describe, expect, test } from "vitest";
import { GameSession } from "../../src/game/domain/game-session";
import { generateRoomCode } from "../../src/game/domain/room-code";
import { calculateAnswerScore } from "../../src/game/domain/scoring";
import { Quiz } from "../../src/quiz/domain/quiz";

const makeQuiz = (questionCount = 1): QuizDto =>
  Quiz.createNew({
    hostId: "host-1",
    id: "quiz-1",
    questions: Array.from({ length: questionCount }, (_, index) => ({
      durationSeconds: 20,
      options: [
        { isCorrect: true, text: `Correct ${index}` },
        { isCorrect: false, text: `Wrong ${index}` },
      ],
      text: `Question ${index}`,
    })),
    title: "Game quiz",
  }).toDto();

describe("scoring", () => {
  test("awards 0 for wrong and late answers", () => {
    expect(
      calculateAnswerScore({
        deadlineAtMs: 20_000,
        isCorrect: false,
        questionStartedAtMs: 0,
        submittedAtMs: 1_000,
      }),
    ).toBe(0);
    expect(
      calculateAnswerScore({
        deadlineAtMs: 20_000,
        isCorrect: true,
        questionStartedAtMs: 0,
        submittedAtMs: 20_001,
      }),
    ).toBe(0);
  });

  test("awards base points plus speed bonus capped at 1000", () => {
    expect(
      calculateAnswerScore({
        deadlineAtMs: 20_000,
        isCorrect: true,
        questionStartedAtMs: 0,
        submittedAtMs: 0,
      }),
    ).toBe(1000);
    expect(
      calculateAnswerScore({
        deadlineAtMs: 20_000,
        isCorrect: true,
        questionStartedAtMs: 0,
        submittedAtMs: 10_000,
      }),
    ).toBe(750);
  });
});

describe("room code generation", () => {
  test("generates uppercase 6-character codes and retries on collisions", () => {
    let calls = 0;
    const code = generateRoomCode(new Set(["AAAAAA"]), () => {
      calls += 1;
      return calls <= 6 ? 0 : 1 / 36;
    });

    expect(code).toBe("BBBBBB");
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
  });
});

describe("GameSession aggregate", () => {
  test("moves through the finite-state machine and exposes public question data", () => {
    const session = GameSession.create({
      quiz: makeQuiz(2),
      roomCode: "ABC123",
    });

    expect(session.status).toBe(GameStatus.LOBBY);
    session.joinPlayer({ id: "player-1", nickname: "Ada" });

    const question = session.start(1_000);

    expect(session.status).toBe(GameStatus.QUESTION_ACTIVE);
    expect(question.deadlineAt).toBe(new Date(21_000).toISOString());
    expect("isCorrect" in question.question.options[0]).toBe(false);

    expect(() => session.revealCurrentQuestion(10_000)).toThrow("Question is still active");

    const reveal = session.revealCurrentQuestion(21_000);
    expect(session.status).toBe(GameStatus.QUESTION_REVEAL);
    expect(reveal.correctOptionIds).toHaveLength(1);

    const leaderboard = session.showLeaderboard();
    expect(session.status).toBe(GameStatus.LEADERBOARD);
    expect(leaderboard.entries).toEqual([
      {
        nickname: "Ada",
        playerId: "player-1",
        rank: 1,
        score: 0,
      },
    ]);

    const nextQuestion = session.nextQuestion(30_000);
    expect(session.status).toBe(GameStatus.QUESTION_ACTIVE);
    expect(nextQuestion.questionIndex).toBe(1);

    session.revealCurrentQuestion(50_000);
    session.showLeaderboard();
    const finished = session.nextQuestion(60_000);

    expect(session.status).toBe(GameStatus.FINISHED);
    expect(finished.leaderboard.entries).toHaveLength(1);
  });

  test("allows host to force reveal before the deadline", () => {
    const session = GameSession.create({
      quiz: makeQuiz(),
      roomCode: "ABC123",
    });
    session.start(0);

    expect(() => session.revealCurrentQuestion(5_000)).toThrow("Question is still active");

    const reveal = session.revealCurrentQuestion(5_000, { force: true });
    expect(session.status).toBe(GameStatus.QUESTION_REVEAL);
    expect(reveal.correctOptionIds).toHaveLength(1);

    session.showLeaderboard();
    expect(session.status).toBe(GameStatus.LEADERBOARD);
  });

  test("scores only the first on-time answer and ignores late answers", () => {
    const quiz = makeQuiz();
    const correctOptionId = quiz.questions[0]?.options.find((option) => option.isCorrect)?.id;
    const wrongOptionId = quiz.questions[0]?.options.find((option) => !option.isCorrect)?.id;
    if (!correctOptionId || !wrongOptionId) {
      throw new Error("Invalid test quiz");
    }

    const session = GameSession.create({
      quiz,
      roomCode: "ABC123",
    });
    session.joinPlayer({ id: "player-1", nickname: "Ada" });
    session.joinPlayer({ id: "player-2", nickname: "Grace" });
    const question = session.start(0);

    expect(
      session.submitAnswer({
        optionId: correctOptionId,
        playerId: "player-1",
        questionId: question.question.id,
        submittedAtMs: 5_000,
      }),
    ).toMatchObject({
      accepted: true,
      scoreAwarded: 875,
    });
    expect(
      session.submitAnswer({
        optionId: wrongOptionId,
        playerId: "player-1",
        questionId: question.question.id,
        submittedAtMs: 6_000,
      }),
    ).toMatchObject({
      accepted: false,
      reason: "Player already answered this question",
    });
    expect(
      session.submitAnswer({
        optionId: correctOptionId,
        playerId: "player-2",
        questionId: question.question.id,
        submittedAtMs: 20_001,
      }),
    ).toMatchObject({
      accepted: false,
      reason: "Question deadline has passed",
    });

    session.revealCurrentQuestion(20_000);
    const leaderboard = session.showLeaderboard();

    expect(leaderboard.entries).toEqual([
      {
        nickname: "Ada",
        playerId: "player-1",
        rank: 1,
        score: 875,
      },
      {
        nickname: "Grace",
        playerId: "player-2",
        rank: 2,
        score: 0,
      },
    ]);
  });
});
