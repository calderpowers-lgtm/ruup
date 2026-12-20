export const DEV_CLOCK_COOKIE = "ruup_dev_now";
export const DEV_TZ_COOKIE = "ruup_dev_tz";

export function isDevClockAllowed(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv !== "production";
}

export function resolveNow(options?: {
  overrideIso?: string | null;
  nodeEnv?: string;
  fallback?: Date;
}): Date {
  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? "development";
  if (!isDevClockAllowed(nodeEnv)) {
    return options?.fallback ?? new Date();
  }
  const override = options?.overrideIso?.trim();
  if (!override) return options?.fallback ?? new Date();
  const parsed = new Date(override);
  if (Number.isNaN(parsed.getTime())) return options?.fallback ?? new Date();
  return parsed;
}

export function assertDevClockAllowed(nodeEnv: string | undefined = process.env.NODE_ENV): void {
  if (!isDevClockAllowed(nodeEnv)) {
    const error = new Error("Dev clock controls are disabled in production.") as Error & {
      status: number;
      code: string;
    };
    error.status = 403;
    error.code = "DEV_CLOCK_DISABLED";
    throw error;
  }
}
