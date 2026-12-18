import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import type { Role } from "../store/types.js";

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_LENGTH = 16;

export interface TokenClaims {
  accountId: number;
  userId: number;
  role: Role;
  name: string;
  exp: number;
}

export type TokenPayload = Omit<TokenClaims, "exp">;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function sign(data: string): string {
  return createHmac("sha256", env.JWT_SECRET).update(data).digest("base64url");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(SCRYPT_SALT_LENGTH);
  const hash = scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");

  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  const saltHex = parts[1];
  const hashHex = parts[2];

  if (!saltHex || !hashHex || saltHex.length % 2 !== 0 || hashHex.length % 2 !== 0) {
    return false;
  }

  try {
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");

    if (salt.length === 0 || expected.length === 0) {
      return false;
    }

    const actual = scryptSync(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function issueToken(payload: TokenPayload, ttlSeconds = env.TOKEN_TTL_SECONDS): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const claims: TokenClaims = {
    accountId: payload.accountId,
    userId: payload.userId,
    role: payload.role,
    name: payload.name,
    exp,
  };
  const body = base64UrlEncode(JSON.stringify(claims));
  const unsigned = `${header}.${body}`;
  const signature = sign(unsigned);

  return `${unsigned}.${signature}`;
}

function isValidClaims(value: unknown): value is TokenClaims {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const claims = value as Record<string, unknown>;

  return (
    typeof claims.accountId === "number" &&
    Number.isInteger(claims.accountId) &&
    typeof claims.userId === "number" &&
    Number.isInteger(claims.userId) &&
    (claims.role === "BUYER" || claims.role === "SELLER") &&
    typeof claims.name === "string" &&
    typeof claims.exp === "number" &&
    Number.isFinite(claims.exp)
  );
}

export function verifyToken(token: string): TokenClaims | null {
  const segments = token.split(".");

  if (segments.length !== 3) {
    return null;
  }

  const headerPart = segments[0];
  const payloadPart = segments[1];
  const signaturePart = segments[2];

  if (!headerPart || !payloadPart || !signaturePart) {
    return null;
  }

  try {
    const expectedSignature = sign(`${headerPart}.${payloadPart}`);
    const actualBuffer = Buffer.from(signaturePart);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
      actualBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(actualBuffer, expectedBuffer)
    ) {
      return null;
    }

    const header: unknown = JSON.parse(base64UrlDecode(headerPart));
    if (
      typeof header !== "object" ||
      header === null ||
      (header as { alg?: unknown }).alg !== "HS256"
    ) {
      return null;
    }

    const payload: unknown = JSON.parse(base64UrlDecode(payloadPart));
    if (!isValidClaims(payload)) {
      return null;
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (payload.exp <= nowSeconds) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function maskPhone(phone: string): string {
  const value = phone.trim();

  if (value.length === 0) {
    return "";
  }

  if (value.length <= 4) {
    return "*".repeat(value.length);
  }

  if (value.length < 8) {
    return `${value.slice(0, 2)}****${value.slice(-2)}`;
  }

  return `${value.slice(0, 3)}****${value.slice(-4)}`;
}
