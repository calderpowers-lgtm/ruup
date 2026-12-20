import { DEMO_PEOPLE } from "../demo-data";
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

export const PREVIEW_STORE_KEY = "ruup.preview.v2";
export const LEGACY_PREVIEW_STORE_KEY = "ruup.preview.v1";
export const CATALOG_VERSION = 2;

export interface PreviewClock {
  now: string | null;
  timeZone: string | null;
}

export interface PreviewState {
  sessionUserId: string | null;
  clock: PreviewClock;
  catalogVersion?: number;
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
      gender: person.gender as Gender,
      preferredGenders: person.preferredGenders,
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
      photos: person.photos,
      prompts: person.prompts,
      transgenderIdentity: person.transgenderIdentity,
      transFilterConsent: person.transFilterConsent,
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

function seededDemo() {
  return DEMO_PEOPLE.map(demoProfile);
}

export function emptyPreviewState(): PreviewState {
  const seeded = seededDemo();
  return {
    sessionUserId: null,
    clock: defaultPreviewClock(),
    catalogVersion: CATALOG_VERSION,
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

function refreshDemoCatalog(state: PreviewState): PreviewState {
  const seeded = seededDemo();
  const demoIds = new Set(seeded.map((item) => item.user.id));
  return {
    ...state,
    catalogVersion: CATALOG_VERSION,
    users: [...state.users.filter((user) => !user.id.startsWith("demo-")), ...seeded.map((item) => item.user)],
    profiles: [
      ...state.profiles.filter((profile) => !profile.userId.startsWith("demo-")),
      ...seeded.map((item) => item.profile),
    ],
    nightStatus: state.nightStatus.filter((item) => !item.userId.startsWith("demo-") || demoIds.has(item.userId)),
    passes: state.passes.filter((pass) => !pass.passedId.startsWith("demo-") || demoIds.has(pass.passedId)),
    blocks: state.blocks.filter(
      (block) =>
        (!block.blockerId.startsWith("demo-") || demoIds.has(block.blockerId)) &&
        (!block.blockedId.startsWith("demo-") || demoIds.has(block.blockedId)),
    ),
  };
}

function needsCatalogRefresh(state: PreviewState): boolean {
  if (state.catalogVersion !== CATALOG_VERSION) return true;
  const demoProfiles = state.profiles.filter((profile) => profile.userId.startsWith("demo-"));
  if (demoProfiles.length !== DEMO_PEOPLE.length) return true;
  return demoProfiles.some(
    (profile) =>
      profile.photos.length < 3 ||
      profile.photos.some((photo) => photo.startsWith("data:image/svg") || !photo.includes("/demo-photos/")),
  );
}

export function loadPreviewState(): PreviewState {
  if (typeof window === "undefined") return emptyPreviewState();
  const raw = window.localStorage.getItem(PREVIEW_STORE_KEY) ?? window.localStorage.getItem(LEGACY_PREVIEW_STORE_KEY);
  if (!raw) {
    const fresh = emptyPreviewState();
    savePreviewState(fresh);
    return fresh;
  }
  try {
    const parsed = JSON.parse(raw) as PreviewState;
    if (!parsed.users?.length) {
      const fresh = emptyPreviewState();
      savePreviewState(fresh);
      return fresh;
    }
    const next = needsCatalogRefresh(parsed) ? refreshDemoCatalog(parsed) : parsed;
    savePreviewState(next);
    window.localStorage.removeItem(LEGACY_PREVIEW_STORE_KEY);
    return next;
  } catch {
    const fresh = emptyPreviewState();
    savePreviewState(fresh);
    return fresh;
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
  if (typeof window !== "undefined") window.localStorage.removeItem(LEGACY_PREVIEW_STORE_KEY);
  return fresh;
}
