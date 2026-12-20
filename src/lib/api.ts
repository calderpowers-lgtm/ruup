import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./config";
import { sessionCookieOptions } from "./auth";
import { errorResponse, requestNow, requireUser } from "./http";
import type { UserRecord } from "./types";

export async function withUser(
  handler: (ctx: { user: UserRecord; now: Date }) => Promise<Response>,
): Promise<Response> {
  try {
    const now = await requestNow();
    const user = await requireUser(now);
    return await handler({ user, now });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function setSessionCookie(token: string, now: Date) {
  const jar = await cookies();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  jar.set(SESSION_COOKIE, token, sessionCookieOptions(expires));
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { ...sessionCookieOptions(new Date(0)), expires: new Date(0) });
}
