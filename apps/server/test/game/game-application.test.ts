import { GameStatus } from "@quiz/shared";
import { describe, expect, test } from "vitest";
import { AdvanceGameUseCase } from "../../src/game/application/advance-game";
import { CreateRoomUseCase } from "../../src/game/application/create-room";
import { JoinRoomUseCase } from "../../src/game/application/join-room";
import { NextQuestionUseCase } from "../../src/game/application/next-question";
import { RevealQuestionUseCase } from "../../src/game/application/reveal-question";
import { StartQuizUseCase } from "../../src/game/application/start-quiz";
import { SubmitAnswerUseCase } from "../../src/game/application/submit-answer";
import type {
  GameSessionResultRepository,
  GameSessionResultSnapshot,
} from "../../src/game/domain/game-session-result-repository";
import { InMemoryGameSessionRepository } from "../../src/game/infrastructure/in-memory-game-session-repository";
import { CreateQuizUseCase } from "../../src/quiz/application/create-quiz";
import { InMemoryQuizRepository } from "../../src/quiz/infrastructure/in-memory-quiz-repository";

const quizInput = {
  questions: [
    {
      durationSeconds: 20,
      options: [
        { isCorrect: true, text: "A" },
        { isCorrect: false, text: "B" },
      ],
      text: "Pick A",
    },
  ],
  title: "Demo quiz",
};

class RecordingResultRepository implements GameSessionResultRepository {
  readonly saved: GameSessionResultSnapshot[] = [];

  async save(result: GameSessionResultSnapshot): Promise<void> {
    this.saved.push(result);
  }
}

const makeDeps = async () => {
  const quizzes = new InMemoryQuizRepository();
  const sessions = new InMemoryGameSessionRepository();
  const results = new RecordingResultRepository();
  const quiz = await new CreateQuizUseCase(quizzes).execute("host-1", quizInput);

  return {
    advanceGame: new AdvanceGameUseCase(sessions, results),
    createRoom: new CreateRoomUseCase(quizzes, sessions),
    joinRoom: new JoinRoomUseCase(sessions),
    nextQuestion: new NextQuestionUseCase(sessions, results),
    quiz,
    revealQuestion: new RevealQuestionUseCase(sessions),
    results,
    sessions,
    startQuiz: new StartQuizUseCase(sessions),
    submitAnswer: new SubmitAnswerUseCase(sessions),
  };
};

describe("game application use cases", () => {
  test("creates a room only for the quiz owner", async () => {
    const deps = await makeDeps();

    await expect(
      deps.createRoom.execute({
        hostId: "host-2",
        quizId: deps.quiz.id,
      }),
    ).rejects.toThrow("Quiz not found");

    const result = await deps.createRoom.execute({
      hostId: "host-1",
      quizId: deps.quiz.id,
    });

    expect(result.roomCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(result.status).toBe(GameStatus.LOBBY);
  });

  test("runs the live session flow through in-memory use cases", async () => {
    const deps = await makeDeps();
    const room = await deps.createRoom.execute({
      hostId: "host-1",
      quizId: deps.quiz.id,
    });
    await deps.joinRoom.execute({
      nickname: "Ada",
      playerId: "player-1",
      roomCode: room.roomCode,
    });

    const started = await deps.startQuiz.execute({
      hostId: "host-1",
      nowMs: 0,
      roomCode: room.roomCode,
    });
    const correctOptionId = deps.quiz.questions[0]?.options.find((option) => option.isCorrect)?.id;
    if (!correctOptionId) {
      throw new Error("Invalid test quiz");
    }

    expect(started.roomState.status).toBe(GameStatus.QUESTION_ACTIVE);
    expect(started.question.questionIndex).toBe(0);

    const answer = await deps.submitAnswer.execute({
      optionId: correctOptionId,
      playerId: "player-1",
      questionId: started.question.question.id,
      roomCode: room.roomCode,
      submittedAtMs: 5_000,
    });

    expect(answer).toMatchObject({
      accepted: true,
      scoreAwarded: 875,
    });

    const reveal = await deps.revealQuestion.execute({
      nowMs: 20_000,
      roomCode: room.roomCode,
    });

    expect(reveal.roomState.status).toBe(GameStatus.LEADERBOARD);
    expect(reveal.leaderboard.entries[0]?.score).toBe(875);

    const next = await deps.nextQuestion.execute({
      hostId: "host-1",
      nowMs: 30_000,
      roomCode: room.roomCode,
    });

    expect(next.kind).toBe("finished");
    expect(next.roomState.status).toBe(GameStatus.FINISHED);
    expect(deps.results.saved).toHaveLength(1);
    expect(deps.results.saved[0]?.leaderboard.entries[0]?.score).toBe(875);
  });

  test("advanceGame force-reveals from QUESTION_ACTIVE then finishes from LEADERBOARD", async () => {
    const deps = await makeDeps();
    const room = await deps.createRoom.execute({
      hostId: "host-1",
      quizId: deps.quiz.id,
    });
    await deps.joinRoom.execute({
      nickname: "Ada",
      playerId: "player-1",
      roomCode: room.roomCode,
    });
    await deps.startQuiz.execute({
      hostId: "host-1",
      nowMs: 0,
      roomCode: room.roomCode,
    });

    const revealed = await deps.advanceGame.execute({
      hostId: "host-1",
      nowMs: 5_000,
      roomCode: room.roomCode,
    });

    expect(revealed.kind).toBe("revealed");
    expect(revealed.roomState.status).toBe(GameStatus.LEADERBOARD);

    const finished = await deps.advanceGame.execute({
      hostId: "host-1",
      nowMs: 10_000,
      roomCode: room.roomCode,
    });

    expect(finished.kind).toBe("finished");
    expect(finished.roomState.status).toBe(GameStatus.FINISHED);
    expect(deps.results.saved).toHaveLength(1);
  });
});
