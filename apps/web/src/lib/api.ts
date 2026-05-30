import type {
  AuthResponseDto,
  CreateQuizRequestDto,
  LoginHostRequestDto,
  QuizDto,
  RegisterHostRequestDto,
} from "@quiz/shared";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "";

export function getStoredToken(): string {
  return localStorage.getItem("quiz.accessToken") ?? "";
}

export function storeToken(token: string): void {
  localStorage.setItem("quiz.accessToken", token);
}

export async function registerHost(input: RegisterHostRequestDto): Promise<AuthResponseDto> {
  return postJson("/auth/register", input);
}

export async function loginHost(input: LoginHostRequestDto): Promise<AuthResponseDto> {
  return postJson("/auth/login", input);
}

export async function createQuiz(input: CreateQuizRequestDto, token: string): Promise<QuizDto> {
  return postJson("/quizzes", input, token);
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
    throw new Error(body?.message ?? "Request failed");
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
