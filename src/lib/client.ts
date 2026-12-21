import { ApiError } from "./http-error";
import { previewRequest } from "./preview/engine";

export { ApiError };

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await previewRequest<T>(path, init);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(500, "PREVIEW_ERROR", error instanceof Error ? error.message : "Preview request failed.");
  }
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function browserTimeZoneAbbrev(): string {
  try {
    const timeZone = browserTimeZone();
    const short = new Intl.DateTimeFormat(undefined, { timeZone, timeZoneName: "short" })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")
      ?.value?.trim();
    if (short) return short;
    const long = new Intl.DateTimeFormat(undefined, { timeZone, timeZoneName: "long" })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")
      ?.value?.trim();
    return long || "";
  } catch {
    return "";
  }
}
