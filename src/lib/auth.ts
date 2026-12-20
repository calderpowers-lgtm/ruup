import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./config";
import { hashToken, newId, newToken } from "./ids";
import { getStore } from "./store";
import type { UserRecord } from "./types";

const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createLoginSession(userId: string, now: Date): Promise<string> {
  const token = newToken();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await getStore().createSession({
    id: newId(),
    userId,
    tokenHash: hashToken(token),
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  });
  return token;
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  };
}

export async function readSessionToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export async function getUserFromToken(token: string | null, now: Date): Promise<UserRecord | null> {
  if (!token) return null;
  const store = getStore();
  const session = await store.getSessionByTokenHash(hashToken(token));
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= now.getTime()) {
    await store.deleteSessionByTokenHash(session.tokenHash);
    return null;
  }
  return store.getUserById(session.userId);
}

export async function getCurrentUser(now: Date): Promise<UserRecord | null> {
  return getUserFromToken(await readSessionToken(), now);
}
