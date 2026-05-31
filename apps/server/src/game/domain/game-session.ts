import {
  type GameFinishedDto,
  GameStatus,
  type LeaderboardDto,
  type LeaderboardEntryDto,
  type PlayerDto,
  type QuestionRevealDto,
  type QuestionShowDto,
  type QuizDto,
  type QuizQuestionDto,
  type RoomStateDto,
} from "@quiz/shared";
import type { GameSessionResultSnapshot } from "./game-session-result-repository";
import { calculateAnswerScore } from "./scoring";

export interface CreateGameSessionInput {
  quiz: QuizDto;
  roomCode: string;
}

export interface JoinPlayerInput {
  id: string;
  nickname: string;
}

export interface SubmitAnswerInput {
  optionId: string;
  playerId: string;
  questionId: string;
  submittedAtMs: number;
}

export interface SubmitAnswerResult {
  accepted: boolean;
  isCorrect?: boolean;
  reason?: string;
  scoreAwarded?: number;
}

interface AnswerRecord {
  isCorrect: boolean;
  optionId: string;
  playerId: string;
  questionId: string;
  scoreAwarded: number;
  submittedAtMs: number;
}

interface ActiveQuestionWindow {
  deadlineAtMs: number;
  questionStartedAtMs: number;
}

export class GameSession {
  private readonly answersByQuestion = new Map<string, Map<string, AnswerRecord>>();
  private currentQuestionIndex: number | null = null;
  private players = new Map<string, PlayerDto>();
  private questionWindow: ActiveQuestionWindow | null = null;
  private state = GameStatus.LOBBY;

  private constructor(
    private readonly roomCode: string,
    private readonly quiz: QuizDto,
  ) {}

  get status(): GameStatus {
    return this.state;
  }

  get code(): string {
    return this.roomCode;
  }

  get hostId(): string {
    return this.quiz.hostId;
  }

  static create(input: CreateGameSessionInput): GameSession {
    return new GameSession(input.roomCode, input.quiz);
  }

  joinPlayer(input: JoinPlayerInput): RoomStateDto {
    const nickname = input.nickname.trim();
    if (!nickname) {
      throw new Error("Nickname is required");
    }

    const existing = this.players.get(input.id);
    if (!existing && this.state !== GameStatus.LOBBY) {
      throw new Error("Room is not accepting new players");
    }

    this.players.set(input.id, {
      id: input.id,
      nickname,
      score: existing?.score ?? 0,
    });

    return this.getRoomState();
  }

  start(nowMs: number): QuestionShowDto {
    this.assertStatus(GameStatus.LOBBY);
    this.currentQuestionIndex = 0;

    return this.activateCurrentQuestion(nowMs);
  }

  submitAnswer(input: SubmitAnswerInput): SubmitAnswerResult {
    if (this.state !== GameStatus.QUESTION_ACTIVE) {
      return {
        accepted: false,
        reason: "Question is not active",
      };
    }

    const question = this.getCurrentQuestion();
    if (input.questionId !== question.id) {
      return {
        accepted: false,
        reason: "Question does not match active question",
      };
    }

    const player = this.players.get(input.playerId);
    if (!player) {
      return {
        accepted: false,
        reason: "Player is not in room",
      };
    }

    const window = this.requireQuestionWindow();
    if (input.submittedAtMs > window.deadlineAtMs) {
      return {
        accepted: false,
        reason: "Question deadline has passed",
      };
    }

    const answers = this.getAnswersForQuestion(question.id);
    if (answers.has(input.playerId)) {
      return {
        accepted: false,
        reason: "Player already answered this question",
      };
    }

    const selectedOption = question.options.find((option) => option.id === input.optionId);
    if (!selectedOption) {
      return {
        accepted: false,
        reason: "Option does not exist",
      };
    }

    const scoreAwarded = calculateAnswerScore({
      deadlineAtMs: window.deadlineAtMs,
      isCorrect: selectedOption.isCorrect,
      questionStartedAtMs: window.questionStartedAtMs,
      submittedAtMs: input.submittedAtMs,
    });
    answers.set(input.playerId, {
      isCorrect: selectedOption.isCorrect,
      optionId: input.optionId,
      playerId: input.playerId,
      questionId: question.id,
      scoreAwarded,
      submittedAtMs: input.submittedAtMs,
    });
    this.players.set(input.playerId, {
      ...player,
      score: player.score + scoreAwarded,
    });

    return {
      accepted: true,
      isCorrect: selectedOption.isCorrect,
      scoreAwarded,
    };
  }

  revealCurrentQuestion(nowMs: number, options?: { force?: boolean }): QuestionRevealDto {
    this.assertStatus(GameStatus.QUESTION_ACTIVE);
    const window = this.requireQuestionWindow();
    if (!options?.force && nowMs < window.deadlineAtMs) {
      throw new Error("Question is still active");
    }

    this.state = GameStatus.QUESTION_REVEAL;

    return this.buildQuestionReveal();
  }

  getPendingQuestionReveal(): QuestionRevealDto {
    this.assertStatus(GameStatus.QUESTION_REVEAL);

    return this.buildQuestionReveal();
  }

  showLeaderboard(): LeaderboardDto {
    this.assertStatus(GameStatus.QUESTION_REVEAL);
    this.state = GameStatus.LEADERBOARD;

    return this.getLeaderboard();
  }

  nextQuestion(nowMs: number): QuestionShowDto | GameFinishedDto {
    this.assertStatus(GameStatus.LEADERBOARD);
    const currentIndex = this.requireCurrentQuestionIndex();
    if (currentIndex >= this.quiz.questions.length - 1) {
      this.state = GameStatus.FINISHED;
      this.questionWindow = null;

      return {
        leaderboard: this.getLeaderboard(),
        roomCode: this.roomCode,
      };
    }

    this.currentQuestionIndex = currentIndex + 1;

    return this.activateCurrentQuestion(nowMs);
  }

  getRoomState(): RoomStateDto {
    return {
      currentQuestionIndex: this.currentQuestionIndex,
      players: [...this.players.values()],
      quizId: this.quiz.id,
      roomCode: this.roomCode,
      status: this.state,
      totalQuestions: this.quiz.questions.length,
    };
  }

  getResultSnapshot(): GameSessionResultSnapshot {
    if (this.state !== GameStatus.FINISHED) {
      throw new Error("Game session is not finished");
    }

    return {
      answers: [...this.answersByQuestion.values()]
        .flatMap((answers) => [...answers.values()])
        .map((answer) => ({
          isCorrect: answer.isCorrect,
          optionId: answer.optionId,
          playerId: answer.playerId,
          questionId: answer.questionId,
          scoreAwarded: answer.scoreAwarded,
          submittedAtMs: answer.submittedAtMs,
        })),
      leaderboard: this.getLeaderboard(),
      players: [...this.players.values()],
      quizId: this.quiz.id,
      roomCode: this.roomCode,
      status: GameStatus.FINISHED,
    };
  }

  getLeaderboard(): LeaderboardDto {
    const entries = [...this.players.values()]
      .sort((left, right) => {
        if (right.score !== left.score) {
          return right.score - left.score;
        }

        return left.nickname.localeCompare(right.nickname);
      })
      .map<LeaderboardEntryDto>((player, index) => ({
        nickname: player.nickname,
        playerId: player.id,
        rank: index + 1,
        score: player.score,
      }));

    return {
      entries,
      roomCode: this.roomCode,
    };
  }

  private activateCurrentQuestion(nowMs: number): QuestionShowDto {
    const question = this.getCurrentQuestion();
    const durationMs = question.durationSeconds * 1000;
    this.state = GameStatus.QUESTION_ACTIVE;
    this.questionWindow = {
      deadlineAtMs: nowMs + durationMs,
      questionStartedAtMs: nowMs,
    };

    return this.buildQuestionShow(question, durationMs, nowMs + durationMs);
  }

  private buildQuestionShow(
    question: QuizQuestionDto,
    durationMs: number,
    deadlineAtMs: number,
  ): QuestionShowDto {
    return {
      deadlineAt: new Date(deadlineAtMs).toISOString(),
      durationMs,
      question: {
        id: question.id,
        options: question.options.map((option) => ({
          id: option.id,
          text: option.text,
        })),
        text: question.text,
      },
      questionIndex: this.requireCurrentQuestionIndex(),
      roomCode: this.roomCode,
      totalQuestions: this.quiz.questions.length,
    };
  }

  private buildQuestionReveal(): QuestionRevealDto {
    const question = this.getCurrentQuestion();
    const answers = [...this.getAnswersForQuestion(question.id).values()].map((answer) => ({
      isCorrect: answer.isCorrect,
      optionId: answer.optionId,
      playerId: answer.playerId,
      scoreAwarded: answer.scoreAwarded,
    }));

    return {
      answers,
      correctOptionIds: question.options
        .filter((option) => option.isCorrect)
        .map((option) => option.id),
      questionId: question.id,
      roomCode: this.roomCode,
    };
  }

  private assertStatus(expected: GameStatus): void {
    if (this.state !== expected) {
      throw new Error(`Expected game status ${expected}, got ${this.state}`);
    }
  }

  private getAnswersForQuestion(questionId: string): Map<string, AnswerRecord> {
    const existing = this.answersByQuestion.get(questionId);
    if (existing) {
      return existing;
    }

    const answers = new Map<string, AnswerRecord>();
    this.answersByQuestion.set(questionId, answers);

    return answers;
  }

  private getCurrentQuestion(): QuizQuestionDto {
    const index = this.requireCurrentQuestionIndex();
    const question = this.quiz.questions[index];
    if (!question) {
      throw new Error("Current question not found");
    }

    return question;
  }

  private requireCurrentQuestionIndex(): number {
    if (this.currentQuestionIndex === null) {
      throw new Error("Current question is not selected");
    }

    return this.currentQuestionIndex;
  }

  private requireQuestionWindow(): ActiveQuestionWindow {
    if (!this.questionWindow) {
      throw new Error("Question timer is not active");
    }

    return this.questionWindow;
  }
}
