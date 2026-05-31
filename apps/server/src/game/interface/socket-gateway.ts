import type {
  ClientToServerEvents,
  ErrorDto,
  QuestionShowDto,
  ServerToClientEvents,
} from "@quiz/shared";
import type { Server, Socket } from "socket.io";
import type { TokenService } from "../../identity/domain/token-service";
import type { UserRepository } from "../../identity/domain/user-repository";
import type { AdvanceGameUseCase } from "../application/advance-game";
import type { CreateRoomUseCase } from "../application/create-room";
import type { JoinRoomUseCase } from "../application/join-room";
import type { RevealQuestionUseCase } from "../application/reveal-question";
import type { StartQuizUseCase } from "../application/start-quiz";
import type { SubmitAnswerUseCase } from "../application/submit-answer";

export interface GameGatewayDependencies {
  advanceGame: AdvanceGameUseCase;
  createRoom: CreateRoomUseCase;
  joinRoom: JoinRoomUseCase;
  revealQuestion: RevealQuestionUseCase;
  startQuiz: StartQuizUseCase;
  submitAnswer: SubmitAnswerUseCase;
}

export interface GameGatewayAuthDependencies {
  tokenService: TokenService;
  users: UserRepository;
}

type QuizSocketServer = Server<ClientToServerEvents, ServerToClientEvents>;
type QuizSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export function registerGameGateway(
  io: QuizSocketServer,
  dependencies: GameGatewayDependencies,
  auth: GameGatewayAuthDependencies,
): void {
  const timers = new Map<string, NodeJS.Timeout>();

  const clearRevealTimer = (roomCode: string) => {
    const existing = timers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      timers.delete(roomCode);
    }
  };

  const scheduleReveal = (roomCode: string, question: QuestionShowDto) => {
    clearRevealTimer(roomCode);

    const delayMs = Math.max(0, new Date(question.deadlineAt).getTime() - Date.now());
    const timer = setTimeout(async () => {
      try {
        const result = await dependencies.revealQuestion.execute({
          nowMs: Date.now(),
          roomCode,
        });
        io.to(roomCode).emit("question:reveal", result.reveal);
        io.to(roomCode).emit("leaderboard:update", result.leaderboard);
        io.to(roomCode).emit("room:state", result.roomState);
      } catch {
        // A host may have already advanced or the room may have ended.
      } finally {
        timers.delete(roomCode);
      }
    }, delayMs);
    timers.set(roomCode, timer);
  };

  io.on("connection", (socket) => {
    socket.on("host:createRoom", async (payload) => {
      try {
        const hostId = await verifyHost(payload.accessToken, auth);
        const state = await dependencies.createRoom.execute({
          hostId,
          quizId: payload.quizId,
        });
        await socket.join(state.roomCode);
        io.to(state.roomCode).emit("room:state", state);
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on("host:startQuiz", async (payload) => {
      try {
        const hostId = await verifyHost(payload.accessToken, auth);
        const result = await dependencies.startQuiz.execute({
          hostId,
          roomCode: payload.roomCode,
        });
        await socket.join(payload.roomCode);
        io.to(payload.roomCode).emit("room:state", result.roomState);
        io.to(payload.roomCode).emit("question:show", result.question);
        scheduleReveal(payload.roomCode, result.question);
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on("host:nextQuestion", async (payload) => {
      try {
        const hostId = await verifyHost(payload.accessToken, auth);
        const result = await dependencies.advanceGame.execute({
          hostId,
          roomCode: payload.roomCode,
        });
        clearRevealTimer(payload.roomCode);
        io.to(payload.roomCode).emit("room:state", result.roomState);

        if (result.kind === "revealed") {
          io.to(payload.roomCode).emit("question:reveal", result.reveal);
          io.to(payload.roomCode).emit("leaderboard:update", result.leaderboard);
          return;
        }

        if (result.kind === "finished") {
          io.to(payload.roomCode).emit("game:finished", result.finished);
          return;
        }

        io.to(payload.roomCode).emit("question:show", result.question);
        scheduleReveal(payload.roomCode, result.question);
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on("player:joinRoom", async (payload) => {
      try {
        const state = await dependencies.joinRoom.execute({
          nickname: payload.nickname,
          playerId: payload.playerId,
          roomCode: payload.roomCode,
        });
        await socket.join(payload.roomCode);
        io.to(payload.roomCode).emit("room:state", state);
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on("player:submitAnswer", async (payload) => {
      try {
        const result = await dependencies.submitAnswer.execute({
          optionId: payload.optionId,
          playerId: payload.playerId,
          questionId: payload.questionId,
          roomCode: payload.roomCode,
        });
        if (!result.accepted) {
          emitError(socket, new Error(result.reason ?? "Answer rejected"));
        }
      } catch (error) {
        emitError(socket, error);
      }
    });
  });
}

async function verifyHost(accessToken: string, auth: GameGatewayAuthDependencies): Promise<string> {
  const payload = auth.tokenService.verify(accessToken);
  const user = await auth.users.findById(payload.userId);
  if (!user) {
    throw new Error("Invalid bearer token");
  }

  return user.id;
}

function emitError(socket: QuizSocket, error: unknown): void {
  const payload: ErrorDto = {
    code: "GAME_ERROR",
    message: error instanceof Error ? error.message : "Game error",
  };

  socket.emit("error", payload);
}
