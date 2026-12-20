import { cookies } from "next/headers";
import { DEV_CLOCK_COOKIE, DEV_TZ_COOKIE, resolveNow } from "./clock";
import { getCurrentUser } from "./auth";
import type { UserRecord } from "./types";

import { ApiError } from "./http-error";

export { ApiError as HttpError };
const HttpError = ApiError;

export async function requestNow(): Promise<Date> {
  const jar = await cookies();
  return resolveNow({
    overrideIso: jar.get(DEV_CLOCK_COOKIE)?.value ?? null,
  });
}

export async function requestTimeZoneHint(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(DEV_TZ_COOKIE)?.value ?? null;
}

export async function requireUser(now: Date): Promise<UserRecord> {
  const user = await getCurrentUser(now);
  if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue.");
  return user;
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message, code: error.code }, { status: error.status });
  }
  if (error && typeof error === "object" && "status" in error && "code" in error) {
    const typed = error as { status: number; code: string; message?: string };
    return Response.json(
      { error: typed.message ?? "Request failed.", code: typed.code },
      { status: typed.status },
    );
  }
  console.error(error);
  return Response.json({ error: "Something went wrong.", code: "INTERNAL" }, { status: 500 });
}

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Send a valid JSON body.");
  }
}
