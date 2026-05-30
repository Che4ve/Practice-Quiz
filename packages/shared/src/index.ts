export const sharedSmoke = "shared-ready";

export const DEFAULT_QUESTION_DURATION_SECONDS = 20;
export const ROOM_CODE_LENGTH = 6;

export enum GameStatus {
  LOBBY = "LOBBY",
  QUESTION_ACTIVE = "QUESTION_ACTIVE",
  QUESTION_REVEAL = "QUESTION_REVEAL",
  LEADERBOARD = "LEADERBOARD",
  FINISHED = "FINISHED",
}

export type Id = string;
export type ISODateString = string;

export interface AuthUserDto {
  id: Id;
  email: string;
}

export interface RegisterHostRequestDto {
  email: string;
  password: string;
}

export interface LoginHostRequestDto {
  email: string;
  password: string;
}

export interface AuthResponseDto {
  accessToken: string;
  user: AuthUserDto;
}

export interface QuizOptionInputDto {
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestionInputDto {
  text: string;
  durationSeconds?: number;
  options: QuizOptionInputDto[];
}

export interface CreateQuizRequestDto {
  title: string;
  questions: QuizQuestionInputDto[];
}

export interface UpdateQuizRequestDto {
  title?: string;
  questions?: QuizQuestionInputDto[];
}

export interface QuizOptionDto {
  id: Id;
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestionDto {
  id: Id;
  text: string;
  durationSeconds: number;
  options: QuizOptionDto[];
}

export interface QuizDto {
  id: Id;
  hostId: Id;
  title: string;
  questions: QuizQuestionDto[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface PublicOptionDto {
  id: Id;
  text: string;
}

export interface PublicQuestionDto {
  id: Id;
  text: string;
  options: PublicOptionDto[];
}

export interface PlayerDto {
  id: Id;
  nickname: string;
  score: number;
}

export interface RoomStateDto {
  roomCode: string;
  quizId: Id;
  status: GameStatus;
  currentQuestionIndex: number | null;
  totalQuestions: number;
  players: PlayerDto[];
}

export interface QuestionShowDto {
  roomCode: string;
  questionIndex: number;
  totalQuestions: number;
  question: PublicQuestionDto;
  durationMs: number;
  deadlineAt: ISODateString;
}

export interface PlayerAnswerRevealDto {
  playerId: Id;
  optionId: Id;
  isCorrect: boolean;
  scoreAwarded: number;
}

export interface QuestionRevealDto {
  roomCode: string;
  questionId: Id;
  correctOptionIds: Id[];
  answers: PlayerAnswerRevealDto[];
}

export interface LeaderboardEntryDto {
  playerId: Id;
  nickname: string;
  score: number;
  rank: number;
}

export interface LeaderboardDto {
  roomCode: string;
  entries: LeaderboardEntryDto[];
}

export interface GameFinishedDto {
  roomCode: string;
  leaderboard: LeaderboardDto;
}

export interface ErrorDto {
  code: string;
  message: string;
}

export interface HostCreateRoomPayload {
  accessToken: string;
  quizId: Id;
}

export interface HostRoomCommandPayload {
  accessToken: string;
  roomCode: string;
}

export interface PlayerJoinRoomPayload {
  roomCode: string;
  playerId: Id;
  nickname: string;
}

export interface PlayerSubmitAnswerPayload {
  roomCode: string;
  playerId: Id;
  questionId: Id;
  optionId: Id;
}

export interface ClientToServerEvents {
  "host:createRoom": (payload: HostCreateRoomPayload) => void;
  "host:startQuiz": (payload: HostRoomCommandPayload) => void;
  "host:nextQuestion": (payload: HostRoomCommandPayload) => void;
  "player:joinRoom": (payload: PlayerJoinRoomPayload) => void;
  "player:submitAnswer": (payload: PlayerSubmitAnswerPayload) => void;
}

export interface ServerToClientEvents {
  "room:state": (payload: RoomStateDto) => void;
  "question:show": (payload: QuestionShowDto) => void;
  "question:reveal": (payload: QuestionRevealDto) => void;
  "leaderboard:update": (payload: LeaderboardDto) => void;
  "game:finished": (payload: GameFinishedDto) => void;
  error: (payload: ErrorDto) => void;
}
