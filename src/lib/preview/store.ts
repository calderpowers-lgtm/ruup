import { DEMO_PEOPLE, STARTER_PHOTOS } from "../demo-data";
import { getNightSession, getZonedParts, sessionBounds, zonedLocalToUtc } from "../night";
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

export const PREVIEW_STORE_KEY = "ruup.preview.v6";
export const LEGACY_PREVIEW_STORE_KEYS = ["ruup.preview.v5", "ruup.preview.v4", "ruup.preview.v3", "ruup.preview.v2", "ruup.preview.v1"];
export const CATALOG_VERSION = 6;
export const DEMO_GUEST_ID = "preview-guest";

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
      maxIncomingRequestsPerHour: null,
      requirePromptReply: false,
      tonightVibe: person.tonightVibe,
      tonightNote: person.tonightNote,
      neighborhood: person.neighborhood,
      goingOutTonight: true,
      pingAtTen: false,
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

function withPreviewDefaults(state: PreviewState): PreviewState {
  return {
    ...state,
    profiles: state.profiles.map((profile) => ({
      ...profile,
      maxIncomingRequestsPerHour: profile.maxIncomingRequestsPerHour ?? null,
      requirePromptReply: Boolean(profile.requirePromptReply),
      tonightVibe: profile.tonightVibe ?? null,
      tonightNote: profile.tonightNote ?? "",
      neighborhood: profile.neighborhood ?? "",
      goingOutTonight: Boolean(profile.goingOutTonight),
      pingAtTen: Boolean(profile.pingAtTen),
    })),
    conversations: state.conversations.map((conversation) => ({
      ...conversation,
      keptPastMorning: Boolean(conversation.keptPastMorning),
      keepRequestedBy: conversation.keepRequestedBy ?? [],
    })),
    messages: state.messages.map((message) => ({
      ...message,
      kind: message.kind === "spot" ? "spot" : "text",
      spot: message.spot
        ? {
            name: message.spot.name,
            neighborhood: message.spot.neighborhood,
            when: message.spot.when,
            status: message.spot.status === "in" || message.spot.status === "another" ? message.spot.status : "pending",
          }
        : undefined,
    })),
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
  const raw =
    window.localStorage.getItem(PREVIEW_STORE_KEY) ??
    LEGACY_PREVIEW_STORE_KEYS.map((key) => window.localStorage.getItem(key)).find(Boolean) ??
    null;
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
    const refreshed = needsCatalogRefresh(parsed) ? refreshDemoCatalog(parsed) : parsed;
    const next = withPreviewDefaults(refreshed);
    savePreviewState(next);
    for (const key of LEGACY_PREVIEW_STORE_KEYS) window.localStorage.removeItem(key);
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

function pairKey(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function minutesBefore(now: Date, minutes: number) {
  return new Date(now.getTime() - minutes * 60 * 1000).toISOString();
}

function ensureDemoGuest(state: PreviewState, now: Date, timeZone: string) {
  const existingUser = state.users.find((user) => user.id === DEMO_GUEST_ID && !user.deletedAt);
  if (!existingUser) {
    state.users.push({
      id: DEMO_GUEST_ID,
      email: "demo@preview.invalid",
      passwordHash: "preview-demo",
      dateOfBirth: "1998-04-12",
      ageConfirmedAt: now.toISOString(),
      createdAt: now.toISOString(),
      deletedAt: null,
    });
  }
  let profile = state.profiles.find((item) => item.userId === DEMO_GUEST_ID);
  if (!profile) {
    profile = {
      userId: DEMO_GUEST_ID,
      displayName: "Alex",
      bio: "Out late, easy company, one good conversation.",
      gender: "nonbinary",
      preferredGenders: ["woman", "man", "nonbinary", "other"],
      minAge: 21,
      maxAge: 39,
      maxDistanceMi: 10,
      timeZone,
      lat: 40.73,
      lng: -73.99,
      locationUpdatedAt: now.toISOString(),
      lastActiveAt: now.toISOString(),
      photos: [...STARTER_PHOTOS],
      prompts: [
        { prompt: "Tonight's move", answer: "One drink, then see who is still interesting." },
        { prompt: "Drink order", answer: "Something cold with citrus." },
      ],
      transgenderIdentity: "no",
      transFilterConsent: true,
      includeTransProfiles: true,
      preferencesComplete: true,
      verificationStatus: "approved",
      verificationUpdatedAt: now.toISOString(),
      notifyEnabled: false,
      privatePreviews: false,
      profileComplete: true,
      maxIncomingRequestsPerHour: null,
      requirePromptReply: false,
      tonightVibe: "Still out",
      tonightNote: "One drink, then see who is still interesting.",
      neighborhood: "Lower East Side",
      goingOutTonight: false,
      pingAtTen: false,
    };
    state.profiles.push(profile);
  } else {
    profile.timeZone = timeZone;
    profile.lastActiveAt = now.toISOString();
    if (profile.photos.length < 5) profile.photos = [...STARTER_PHOTOS];
    if (!profile.profileComplete || profile.verificationStatus !== "approved" || !profile.preferencesComplete) {
      profile.displayName = profile.displayName || "Alex";
      profile.profileComplete = true;
      profile.preferencesComplete = true;
      profile.verificationStatus = "approved";
      profile.photos = profile.photos.length ? profile.photos : [...STARTER_PHOTOS];
    }
    if (profile.lat == null || profile.lng == null) {
      profile.lat = 40.73;
      profile.lng = -73.99;
      profile.locationUpdatedAt = now.toISOString();
    }
    if (profile.maxIncomingRequestsPerHour === undefined) profile.maxIncomingRequestsPerHour = null;
    if (profile.requirePromptReply == null) profile.requirePromptReply = false;
    if (!profile.neighborhood) profile.neighborhood = "Lower East Side";
    if (!profile.tonightVibe) profile.tonightVibe = "Still out";
    if (profile.tonightNote == null) profile.tonightNote = "";
    if (profile.goingOutTonight == null) profile.goingOutTonight = false;
    if (profile.pingAtTen == null) profile.pingAtTen = false;
  }
  return profile;
}

function seedDemoInbox(state: PreviewState, now: Date, timeZone: string, sessionId: string) {
  const expiresAt = sessionBounds(sessionId, timeZone).closesAt.toISOString();

  const requests = [
    { id: "demo-sable", body: "Still out, or already calling it?", minutesAgo: 18 },
    { id: "demo-rio", body: "The late kitchen is still open if you want company.", minutesAgo: 11 },
    { id: "demo-quinn", body: "One more song, then somewhere quieter?", minutesAgo: 4 },
  ];
  for (const request of requests) {
    const [userA, userB] = pairKey(DEMO_GUEST_ID, request.id);
    const conversationId = `demo-request-${request.id}`;
    if (state.conversations.some((conversation) => conversation.id === conversationId)) continue;
    const createdAt = minutesBefore(now, request.minutesAgo);
    state.conversations.push({
      id: conversationId,
      sessionId,
      userA,
      userB,
      initiatorId: request.id,
      status: "request",
      timeZone,
      createdAt,
      expiresAt,
      lastMessageAt: createdAt,
    });
    state.messages.push({
      id: `${conversationId}-1`,
      conversationId,
      senderId: request.id,
      body: request.body,
      createdAt,
      deliveredAt: createdAt,
      readAt: null,
    });
  }

  const chats = [
    {
      id: "demo-mira",
      minutesAgo: 26,
      lines: [
        { from: "demo-mira", body: "You still near the river?", offset: 26 },
        { from: DEMO_GUEST_ID, body: "Yeah. One drink, then a walk.", offset: 22 },
        { from: "demo-mira", body: "Good. I'm still out.", offset: 16 },
      ],
    },
    {
      id: "demo-jun",
      minutesAgo: 9,
      lines: [
        { from: "demo-jun", body: "Quiet table if you want it.", offset: 14 },
        { from: DEMO_GUEST_ID, body: "On my way.", offset: 12 },
        { from: "demo-jun", body: "Saved you the seat by the window.", offset: 9 },
      ],
    },
  ];
  for (const chat of chats) {
    const [userA, userB] = pairKey(DEMO_GUEST_ID, chat.id);
    const conversationId = `demo-chat-${chat.id}`;
    if (state.conversations.some((conversation) => conversation.id === conversationId)) continue;
    const lastAt = minutesBefore(now, chat.minutesAgo);
    state.conversations.push({
      id: conversationId,
      sessionId,
      userA,
      userB,
      initiatorId: chat.id,
      status: "active",
      timeZone,
      createdAt: minutesBefore(now, chat.lines[0].offset),
      expiresAt,
      lastMessageAt: lastAt,
    });
    chat.lines.forEach((line, index) => {
      const createdAt = minutesBefore(now, line.offset);
      const mine = line.from === DEMO_GUEST_ID;
      state.messages.push({
        id: `${conversationId}-${index + 1}`,
        conversationId,
        senderId: line.from,
        body: line.body,
        createdAt,
        deliveredAt: createdAt,
        readAt: mine || index < chat.lines.length - 1 ? createdAt : null,
      });
    });
  }
}

export function prepareDemoSession(state: PreviewState, now: Date, timeZone: string): PreviewState {
  const profile = ensureDemoGuest(state, now, timeZone);
  const night = getNightSession(now, profile.timeZone);
  if (night.phase === "open" && night.sessionId) {
    const existing = state.nightStatus.find((item) => item.userId === DEMO_GUEST_ID && item.sessionId === night.sessionId);
    if (existing) {
      existing.isUp = true;
      existing.wentUpAt = existing.wentUpAt ?? now.toISOString();
    } else {
      state.nightStatus.push({ userId: DEMO_GUEST_ID, sessionId: night.sessionId, isUp: true, wentUpAt: now.toISOString() });
    }
    seedDemoInbox(state, now, profile.timeZone, night.sessionId);
  }
  state.sessionUserId = DEMO_GUEST_ID;
  state.catalogVersion = CATALOG_VERSION;
  return state;
}

export function resetPreviewState(): PreviewState {
  const fresh = emptyPreviewState();
  savePreviewState(fresh);
  if (typeof window !== "undefined") {
    for (const key of LEGACY_PREVIEW_STORE_KEYS) window.localStorage.removeItem(key);
  }
  return fresh;
}
