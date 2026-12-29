import crypto from "node:crypto";
import type { TournamentCategory } from "@/lib/types/database";

export const REG_SESSION_COOKIE = "sft_reg_access";
export const RECEIPT_COOKIE = "sft_receipt";

const REG_SESSION_TTL_SECONDS = 60 * 60 * 2; // 2 hours
const RECEIPT_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface RegistrationSessionPayload {
  verified: boolean;
  termsAccepted: boolean;
  category?: TournamentCategory;
  exp: number;
}

export interface ReceiptCookiePayload {
  registrationNumbers: string[];
  exp: number;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be set (minimum 16 characters).");
    }
    // Stable dev-only fallback derived strictly inside Node process (never shipped to client)
    return "dev-only-sanskrit-football-ephemeral-secret-change-in-env";
  }
  return secret;
}

export function signPayload<T extends object>(payload: T, secret?: string): string {
  const key = secret ?? getSessionSecret();
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", key)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyPayload<T extends { exp: number }>(
  token: string | undefined | null,
  secret?: string
): T | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const key = secret ?? getSessionSecret();
  const expectedSig = crypto
    .createHmac("sha256", key)
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as T;
    if (typeof parsed.exp !== "number" || Date.now() >= parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createRegistrationSessionToken(
  input: Omit<RegistrationSessionPayload, "exp">,
  secret?: string
): string {
  return signPayload<RegistrationSessionPayload>(
    {
      ...input,
      exp: Date.now() + REG_SESSION_TTL_SECONDS * 1000,
    },
    secret
  );
}

export function verifyRegistrationSessionToken(
  token: string | undefined | null,
  secret?: string
): RegistrationSessionPayload | null {
  const payload = verifyPayload<RegistrationSessionPayload>(token, secret);
  if (!payload || payload.verified !== true) return null;
  return payload;
}

export function createReceiptCookieToken(
  registrationNumbers: string[],
  secret?: string
): string {
  const unique = Array.from(new Set(registrationNumbers)).slice(-10);
  return signPayload<ReceiptCookiePayload>(
    {
      registrationNumbers: unique,
      exp: Date.now() + RECEIPT_TTL_SECONDS * 1000,
    },
    secret
  );
}

export function verifyReceiptCookieToken(
  token: string | undefined | null,
  secret?: string
): ReceiptCookiePayload | null {
  const payload = verifyPayload<ReceiptCookiePayload>(token, secret);
  if (!payload || !Array.isArray(payload.registrationNumbers)) return null;
  return payload;
}

/**
 * Constant-time password comparison via SHA-256 digests so password length never leaks.
 */
export function constantTimePasswordEquals(
  input: string,
  expected: string
): boolean {
  const hashA = crypto.createHash("sha256").update(input, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export { REG_SESSION_TTL_SECONDS, RECEIPT_TTL_SECONDS };
