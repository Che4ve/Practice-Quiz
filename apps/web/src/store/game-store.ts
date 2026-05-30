import type {
  ErrorDto,
  GameFinishedDto,
  LeaderboardDto,
  QuestionRevealDto,
  QuestionShowDto,
  RoomStateDto,
} from "@quiz/shared";
import { create } from "zustand";
import { socket } from "../lib/socket";

interface GameStoreState {
  error: ErrorDto | null;
  finished: GameFinishedDto | null;
  leaderboard: LeaderboardDto | null;
  question: QuestionShowDto | null;
  reveal: QuestionRevealDto | null;
  roomState: RoomStateDto | null;
  bindSocket: () => void;
  clearError: () => void;
}

let socketBound = false;

export const useGameStore = create<GameStoreState>((set) => ({
  bindSocket: () => {
    if (socketBound) {
      return;
    }
    socketBound = true;

    socket.on("room:state", (roomState) => set({ roomState }));
    socket.on("question:show", (question) =>
      set({
        error: null,
        finished: null,
        question,
        reveal: null,
      }),
    );
    socket.on("question:reveal", (reveal) => set({ reveal }));
    socket.on("leaderboard:update", (leaderboard) => set({ leaderboard }));
    socket.on("game:finished", (finished) =>
      set({
        finished,
        leaderboard: finished.leaderboard,
      }),
    );
    socket.on("error", (error) => set({ error }));
  },
  clearError: () => set({ error: null }),
  error: null,
  finished: null,
  leaderboard: null,
  question: null,
  reveal: null,
  roomState: null,
}));
