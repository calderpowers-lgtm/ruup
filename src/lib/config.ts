import path from "node:path";

export function dataDir(): string {
  return path.resolve(
    /* turbopackIgnore: true */ process.env.RUUP_DATA_DIR || path.join(process.cwd(), "data"),
  );
}

export function sessionSecret(): string {
  return process.env.RUUP_SESSION_SECRET || "ruup-dev-session-secret-change-me";
}

export function cronSecret(): string {
  return process.env.RUUP_CRON_SECRET || "ruup-dev-cron-secret";
}

export function newConversationsPerNight(): number {
  const raw = Number(process.env.RUUP_NEW_CONVERSATIONS_PER_NIGHT || "12");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 12;
}

export function reportRetentionDays(): number {
  const raw = Number(process.env.RUUP_REPORT_RETENTION_DAYS || "90");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 90;
}

export function supabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export const SESSION_COOKIE = "ruup_session";
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
export const INTRO_MAX_CHARS = 280;
export const MESSAGE_MAX_CHARS = 1000;
export const ONLINE_WINDOW_MS = 3 * 60 * 1000;
export const MAX_PHOTOS = 5;
