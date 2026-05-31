import type {
  AuthResponseDto,
  AuthUserDto,
  CreateQuizRequestDto,
  LoginHostRequestDto,
  QuizDto,
  RegisterHostRequestDto,
  UpdateQuizRequestDto,
} from "@quiz/shared";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "";
const TOKEN_STORAGE_KEY = "quiz.accessToken";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isUnauthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
}

export function storeToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export async function registerHost(input: RegisterHostRequestDto): Promise<AuthResponseDto> {
  return postJson("/auth/register", input);
}

export async function loginHost(input: LoginHostRequestDto): Promise<AuthResponseDto> {
  return postJson("/auth/login", input);
}

export async function fetchCurrentHost(token: string): Promise<AuthUserDto> {
  return requestJson("/auth/me", {
    headers: authHeaders(token),
  });
}

export async function createQuiz(input: CreateQuizRequestDto, token: string): Promise<QuizDto> {
  return postJson("/quizzes", input, token);
}

export async function updateQuiz(
  quizId: string,
  input: UpdateQuizRequestDto,
  token: string,
): Promise<QuizDto> {
  return requestJson(`/quizzes/${quizId}`, {
    body: JSON.stringify(input),
    headers: {
      "content-type": "application/json",
      ...authHeaders(token),
    },
    method: "PUT",
  });
}

export async function listQuizzes(token: string): Promise<QuizDto[]> {
  return requestJson("/quizzes", {
    headers: authHeaders(token),
  });
}

async function postJson<TInput, TOutput>(
  path: string,
  input: TInput,
  token?: string,
): Promise<TOutput> {
  return requestJson(path, {
    body: JSON.stringify(input),
    headers: {
      "content-type": "application/json",
      ...authHeaders(token),
    },
    method: "POST",
  });
}

async function requestJson<TOutput>(path: string, init: RequestInit): Promise<TOutput> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(body?.message ?? "Request failed", response.status);
  }

  return body as TOutput;
}

function authHeaders(token?: string): HeadersInit {
  return token
    ? {
        authorization: `Bearer ${token}`,
      }
    : {};
}
