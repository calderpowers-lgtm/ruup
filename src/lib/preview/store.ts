import { DEMO_PEOPLE, demoPortrait } from "../demo-data";
import { getZonedParts, zonedLocalToUtc } from "../night";
import type {
  BlockRecord,
  ConversationRecord,
  Gender,
  MessageRecord,
  NightStatusRecord,
  PassRecord,
  ProfileRecord,
  ReportRecord,
  UserRecord,
} from "../types";

export const PREVIEW_STORE_KEY = "ruup.preview.v1";

export interface PreviewClock {
  now: string | null;
  timeZone: string | null;
}

export interface PreviewState {
  sessionUserId: string | null;
  clock: PreviewClock;
  users: UserRecord[];
  profiles: ProfileRecord[];
  nightStatus: NightStatusRecord[];
  passes: PassRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  blocks: BlockRecord[];
  reports: ReportRecord[];
  limits: Array<{ userId: string; sessionId: string; newConversations: number }>;
}

function demoProfile(person: (typeof DEMO_PEOPLE)[number], index: number): {
  user: UserRecord;
  profile: ProfileRecord;
} {
  const genders: Gender[] = ["woman", "man", "nonbinary", "woman"];
  const photos = [0, 1, 2, 3, 4].map((slot) =>
    demoPortrait(`${person.displayName}${slot + 1}`, slot % 2 === 0 ? person.accent : "#F5F3EC"),
  );
  return {
    user: {
      id: person.id,
      email: `${person.id}@preview.invalid`,
      passwordHash: "preview-demo",
      dateOfBirth: `${2026 - person.age}-04-12`,
      ageConfirmedAt: "2026-01-01T00:00:00.000Z",
      createdAt: "2026-01-01T00:00:00.000Z",
      deletedAt: null,
    },
    profile: {
      userId: person.id,
      displayName: person.displayName,
      bio: person.bio,
      gender: genders[index] ?? "other",
      preferredGenders: ["woman", "man", "nonbinary", "other"],
      minAge: 18,
      maxAge: 99,
      maxDistanceMi: 25,
      timeZone: "America/New_York",
      lat: 40.73 + index * 0.01,
      lng: -73.99,
      locationUpdatedAt: "2026-12-21T04:30:00.000Z",
      lastActiveAt: person.onlineNow
        ? "2026-12-21T04:29:00.000Z"
        : "2026-12-21T04:18:00.000Z",
      photos,
      prompts: [{ prompt: "Tonight I am looking for", answer: person.bio }],
      transgenderIdentity: "undisclosed",
      transFilterConsent: false,
      includeTransProfiles: true,
      preferencesComplete: true,
      verificationStatus: "approved",
      verificationUpdatedAt: "2026-12-21T04:00:00.000Z",
      notifyEnabled: false,
      privatePreviews: false,
      profileComplete: true,
    },
  };
}

function defaultPreviewClock(): PreviewClock {
  const timeZone =
    typeof window === "undefined"
      ? "UTC"
      : Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = getZonedParts(new Date(), timeZone);
  const night = zonedLocalToUtc(timeZone, parts.year, parts.month, parts.day, 23, 30, 0);
  return { now: night.toISOString(), timeZone };
}

export function emptyPreviewState(): PreviewState {
  const seeded = DEMO_PEOPLE.map(demoProfile);
  return {
    sessionUserId: null,
    clock: defaultPreviewClock(),
    users: seeded.map((item) => item.user),
    profiles: seeded.map((item) => item.profile),
    nightStatus: [],
    passes: [],
    conversations: [],
    messages: [],
    blocks: [],
    reports: [],
    limits: [],
  };
}

export function loadPreviewState(): PreviewState {
  if (typeof window === "undefined") return emptyPreviewState();
  const raw = window.localStorage.getItem(PREVIEW_STORE_KEY);
  if (!raw) {
    const fresh = emptyPreviewState();
    savePreviewState(fresh);
    return fresh;
  }
  try {
    const parsed = JSON.parse(raw) as PreviewState;
    if (!parsed.users?.length) return emptyPreviewState();
    return parsed;
  } catch {
    return emptyPreviewState();
  }
}

export function savePreviewState(state: PreviewState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREVIEW_STORE_KEY, JSON.stringify(state));
  } catch {
    throw new Error("This browser preview is out of storage. Reset demo data or use smaller photos.");
  }
}

export function resetPreviewState(): PreviewState {
  const fresh = emptyPreviewState();
  savePreviewState(fresh);
  return fresh;
}
