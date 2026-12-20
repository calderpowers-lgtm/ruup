import type { NightSession } from "./types";

export const NIGHT_OPEN_HOUR = 22;
export const NIGHT_CLOSE_HOUR = 7;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "0";
  let hour = Number(read("hour"));
  if (hour === 24) hour = 0;
  return {
    year: Number(read("year")),
    month: Number(read("month")),
    day: Number(read("day")),
    hour,
    minute: Number(read("minute")),
    second: Number(read("second")),
    weekday: WEEKDAY_INDEX[read("weekday")] ?? 0,
  };
}

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatLocalDate(parts: Pick<ZonedParts, "year" | "month" | "day">): string {
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function addCalendarDays(
  year: number,
  month: number,
  day: number,
  delta: number,
): { year: number; month: number; day: number } {
  const utc = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

export function zonedLocalToUtc(
  timeZone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute = 0,
  second = 0,
): Date {
  const desired = Date.UTC(year, month - 1, day, hour, minute, second);
  let utc = desired;
  for (let i = 0; i < 4; i += 1) {
    const parts = getZonedParts(new Date(utc), timeZone);
    const actual = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    const diff = desired - actual;
    if (diff === 0) break;
    utc += diff;
  }
  return new Date(utc);
}

export function isNightOpenAt(date: Date, timeZone: string): boolean {
  const { hour } = getZonedParts(date, timeZone);
  return hour >= NIGHT_OPEN_HOUR || hour < NIGHT_CLOSE_HOUR;
}

export function nightSessionIdFor(date: Date, timeZone: string): string | null {
  if (!isNightOpenAt(date, timeZone)) return null;
  const parts = getZonedParts(date, timeZone);
  if (parts.hour < NIGHT_CLOSE_HOUR) {
    const previous = addCalendarDays(parts.year, parts.month, parts.day, -1);
    return formatLocalDate(previous);
  }
  return formatLocalDate(parts);
}

export function sessionBounds(
  sessionId: string,
  timeZone: string,
): { opensAt: Date; closesAt: Date } {
  const [year, month, day] = sessionId.split("-").map(Number);
  const next = addCalendarDays(year, month, day, 1);
  return {
    opensAt: zonedLocalToUtc(timeZone, year, month, day, NIGHT_OPEN_HOUR, 0, 0),
    closesAt: zonedLocalToUtc(
      timeZone,
      next.year,
      next.month,
      next.day,
      NIGHT_CLOSE_HOUR,
      0,
      0,
    ),
  };
}

export function nextOpenAt(date: Date, timeZone: string): Date {
  const parts = getZonedParts(date, timeZone);
  if (parts.hour < NIGHT_OPEN_HOUR && parts.hour >= NIGHT_CLOSE_HOUR) {
    return zonedLocalToUtc(
      timeZone,
      parts.year,
      parts.month,
      parts.day,
      NIGHT_OPEN_HOUR,
      0,
      0,
    );
  }
  const next = addCalendarDays(parts.year, parts.month, parts.day, 1);
  return zonedLocalToUtc(
    timeZone,
    next.year,
    next.month,
    next.day,
    NIGHT_OPEN_HOUR,
    0,
    0,
  );
}

export function getNightSession(date: Date, timeZone: string): NightSession {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = getZonedParts(date, tz);
  const localDate = formatLocalDate(parts);
  const localTime = `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
  const open = isNightOpenAt(date, tz);
  if (open) {
    const sessionId = nightSessionIdFor(date, tz)!;
    const bounds = sessionBounds(sessionId, tz);
    return {
      phase: "open",
      sessionId,
      timeZone: tz,
      localDate,
      localTime,
      opensAt: bounds.opensAt.toISOString(),
      closesAt: bounds.closesAt.toISOString(),
      msUntilOpen: 0,
      msUntilClose: Math.max(0, bounds.closesAt.getTime() - date.getTime()),
    };
  }
  const opensAt = nextOpenAt(date, tz);
  return {
    phase: "closed",
    sessionId: null,
    timeZone: tz,
    localDate,
    localTime,
    opensAt: opensAt.toISOString(),
    closesAt: opensAt.toISOString(),
    msUntilOpen: Math.max(0, opensAt.getTime() - date.getTime()),
    msUntilClose: 0,
  };
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}
