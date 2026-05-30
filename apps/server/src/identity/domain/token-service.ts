export interface TokenPayload {
  email: string;
  exp?: number;
  userId: string;
}

export interface TokenService {
  issue(payload: Omit<TokenPayload, "exp">): string;
  verify(token: string): TokenPayload;
}
