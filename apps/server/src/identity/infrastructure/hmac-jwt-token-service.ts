import { createHmac, timingSafeEqual } from "node:crypto";
import type { TokenPayload, TokenService } from "../domain/token-service";

interface JwtHeader {
  alg: "HS256";
  typ: "JWT";
}

export class HmacJwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresInSeconds = 900,
  ) {}

  issue(payload: Omit<TokenPayload, "exp">): string {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const header: JwtHeader = {
      alg: "HS256",
      typ: "JWT",
    };
    const tokenPayload: TokenPayload = {
      ...payload,
      exp: nowSeconds + this.expiresInSeconds,
    };
    const unsigned = `${base64UrlJson(header)}.${base64UrlJson(tokenPayload)}`;

    return `${unsigned}.${this.sign(unsigned)}`;
  }

  verify(token: string): TokenPayload {
    const [headerPart, payloadPart, signature] = token.split(".");
    if (!headerPart || !payloadPart || !signature) {
      throw new Error("Invalid token");
    }

    const unsigned = `${headerPart}.${payloadPart}`;
    const expectedSignature = this.sign(unsigned);
    if (!safeEqual(signature, expectedSignature)) {
      throw new Error("Invalid token");
    }

    const header = parseBase64UrlJson<JwtHeader>(headerPart);
    if (header.alg !== "HS256" || header.typ !== "JWT") {
      throw new Error("Invalid token");
    }

    const payload = parseBase64UrlJson<TokenPayload>(payloadPart);
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      throw new Error("Token expired");
    }

    return payload;
  }

  private sign(unsignedToken: string): string {
    return createHmac("sha256", this.secret).update(unsignedToken).digest("base64url");
  }
}

function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function parseBase64UrlJson<T>(value: string): T {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as T;
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}
