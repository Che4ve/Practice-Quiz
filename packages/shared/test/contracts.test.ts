import { expect, test } from "vitest";
import {
  type ClientToServerEvents,
  DEFAULT_QUESTION_DURATION_SECONDS,
  GameStatus,
  type QuestionShowDto,
  type ServerToClientEvents,
} from "../src/index";

test("game statuses expose the complete finite-state machine order", () => {
  expect(Object.values(GameStatus)).toEqual([
    "LOBBY",
    "QUESTION_ACTIVE",
    "QUESTION_REVEAL",
    "LEADERBOARD",
    "FINISHED",
  ]);
});

test("question show DTO never exposes correctness flags", () => {
  const dto = {
    deadlineAt: "2026-05-30T12:00:00.000Z",
    durationMs: DEFAULT_QUESTION_DURATION_SECONDS * 1000,
    question: {
      id: "question-1",
      options: [
        {
          id: "option-1",
          text: "A",
        },
      ],
      text: "Pick one",
    },
    questionIndex: 0,
    roomCode: "ABC123",
    totalQuestions: 1,
  } satisfies QuestionShowDto;

  expect("isCorrect" in dto.question.options[0]).toBe(false);
});

test("socket contracts include all required client and server events", () => {
  const clientEvents = [
    "host:createRoom",
    "host:startQuiz",
    "host:nextQuestion",
    "player:joinRoom",
    "player:submitAnswer",
  ] satisfies Array<keyof ClientToServerEvents>;

  const serverEvents = [
    "room:state",
    "question:show",
    "question:reveal",
    "leaderboard:update",
    "game:finished",
    "error",
  ] satisfies Array<keyof ServerToClientEvents>;

  expect(clientEvents).toHaveLength(5);
  expect(serverEvents).toHaveLength(6);
});
