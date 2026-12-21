import { ageOnDate, isAdult, parseDateOfBirth } from "../age";
import { activityLabel } from "../distance";
import { ApiError } from "../http-error";
import {
  addCalendarDays,
  formatLocalDate,
  getNightSession,
  getZonedParts,
  isValidTimeZone,
  sessionBounds,
  zonedLocalToUtc,
} from "../night";
import { mutuallyCompatible, normalizeGenders, normalizeTransIdentity } from "../prefs";
import type {
  ConversationView,
  Gender,
  InboxItem,
  MeResponse,
  ProfilePrompt,
  ProfileRecord,
  PublicProfile,
  SpotInvite,
  TonightVibe,
  UserRecord,
} from "../types";
import { TONIGHT_VIBES } from "../types";
import { demoPerson } from "../demo-data";
import { compressImageFile, starterPortraits } from "./photos";
import {
  DEMO_GUEST_ID,
  loadPreviewState,
  prepareDemoSession,
  resetPreviewState,
  savePreviewState,
  type PreviewState,
} from "./store";

const INTRO_MAX = 280;
const MESSAGE_MAX = 1000;
const MAX_PHOTOS = 5;
const NIGHT_LIMIT = 12;

function newId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, "");
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

function hashPassword(password: string): string {
  let hash = 0;
  for (let i = 0; i < password.length; i += 1) hash = (hash * 33 + password.charCodeAt(i)) >>> 0;
  return `preview:${hash}:${password.length}`;
}

function pairKey(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function isDemoId(id: string): boolean {
  return id.startsWith("demo-");
}

function otherActivity(other: ProfileRecord, now: Date) {
  const demo = demoPerson(other.userId);
  if (!demo) return activityLabel(other.lastActiveAt, now);
  const lastActiveAt = new Date(now.getTime() - demo.minutesAgo * 60 * 1000).toISOString();
  return activityLabel(lastActiveAt, now);
}

function demoReply(otherId: string, priorCount: number) {
  const person = demoPerson(otherId);
  if (!person) return "Yes. Still nearby if you want to meet.";
  if (priorCount <= 2) return person.reply;
  const followUps = [
    "Still nearby. Tell me where you ended up.",
    "I can meet in a few if the night still feels easy.",
    "Send the spot. I'll head that way.",
  ];
  return followUps[priorCount % followUps.length];
}

function spotBody(spot: Pick<SpotInvite, "name" | "neighborhood" | "when">) {
  return `${spot.name} · ${spot.neighborhood} · ${spot.when}`;
}

function readSpot(body: Record<string, unknown>, fallbackNeighborhood: string): SpotInvite | null {
  const raw = body.spot;
  if (!raw || typeof raw !== "object") return null;
  const spot = raw as Record<string, unknown>;
  const name = String(spot.name ?? "").trim();
  const neighborhood = String(spot.neighborhood ?? fallbackNeighborhood).trim() || "nearby";
  const when = String(spot.when ?? "").trim();
  if (!name || name.length > 48) return null;
  if (!when || when.length > 24) return null;
  return { name, neighborhood: neighborhood.slice(0, 40), when, status: "pending" };
}

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function previewNow(state = loadPreviewState()): Date {
  if (state.clock.now) {
    const parsed = new Date(state.clock.now);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function persist(state: PreviewState) {
  savePreviewState(state);
  return state;
}

function requireUser(state: PreviewState): UserRecord {
  const user = state.users.find((item) => item.id === state.sessionUserId && !item.deletedAt);
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  return user;
}

function requireProfile(state: PreviewState, userId: string): ProfileRecord {
  const profile = state.profiles.find((item) => item.userId === userId);
  if (!profile) throw new ApiError(400, "PROFILE_REQUIRED", "Finish your profile first.");
  return profile;
}

function emptyProfile(userId: string, timeZone: string, now: Date): ProfileRecord {
  return {
    userId,
    displayName: "",
    bio: "",
    gender: "other",
    preferredGenders: ["woman", "man", "nonbinary", "other"],
    minAge: 18,
    maxAge: 99,
    maxDistanceMi: 10,
    timeZone,
    lat: null,
    lng: null,
    locationUpdatedAt: null,
    lastActiveAt: now.toISOString(),
    photos: [],
    prompts: [],
    transgenderIdentity: "undisclosed",
    transFilterConsent: false,
    includeTransProfiles: true,
    preferencesComplete: false,
    verificationStatus: "unverified",
    verificationUpdatedAt: null,
    notifyEnabled: false,
    privatePreviews: false,
    profileComplete: false,
    maxIncomingRequestsPerHour: null,
    requirePromptReply: false,
    tonightVibe: null,
    tonightNote: "",
    neighborhood: "",
    goingOutTonight: false,
    pingAtTen: false,
  };
}

function normalizeVibe(value: unknown): TonightVibe | null {
  return TONIGHT_VIBES.includes(value as TonightVibe) ? (value as TonightVibe) : null;
}

function nearbyOnlineCount(state: PreviewState, userId: string, now: Date) {
  return state.profiles.filter((profile) => {
    if (!isDemoId(profile.userId) || profile.userId === userId) return false;
    return otherActivity(profile, now).onlineNow;
  }).length;
}

function goingOutCount(state: PreviewState, userId: string) {
  const others = state.profiles.filter(
    (profile) => profile.userId !== userId && profile.verificationStatus === "approved" && profile.goingOutTonight,
  ).length;
  const self = state.profiles.find((profile) => profile.userId === userId)?.goingOutTonight ? 1 : 0;
  return 24 + others + self;
}

function canJoin(profile: ProfileRecord): boolean {
  return (
    profile.profileComplete &&
    profile.preferencesComplete &&
    profile.verificationStatus === "approved"
  );
}

function toPublic(profile: ProfileRecord, age: number, extras?: Partial<PublicProfile>): PublicProfile {
  return {
    id: profile.userId,
    displayName: profile.displayName,
    age,
    bio: profile.bio,
    gender: profile.gender,
    photos: profile.photos,
    prompts: profile.prompts ?? [],
    verified: profile.verificationStatus === "approved",
    fictional: isDemoId(profile.userId),
    requirePromptReply: Boolean(profile.requirePromptReply),
    tonightVibe: profile.tonightVibe ?? null,
    tonightNote: profile.tonightNote ?? "",
    neighborhood: profile.neighborhood ?? "",
    ...extras,
  };
}

function blockedEitherWay(state: PreviewState, a: string, b: string): boolean {
  return state.blocks.some(
    (block) =>
      (block.blockerId === a && block.blockedId === b) ||
      (block.blockerId === b && block.blockedId === a),
  );
}

function bothHaveMessaged(state: PreviewState, conversationId: string, userA: string, userB: string) {
  const messages = state.messages.filter((message) => message.conversationId === conversationId);
  return messages.some((message) => message.senderId === userA) && messages.some((message) => message.senderId === userB);
}

function cleanup(state: PreviewState, now: Date) {
  for (const profile of state.profiles) {
    const night = getNightSession(now, profile.timeZone);
    if (night.phase === "closed") {
      const [year, month, day] = night.localDate.split("-").map(Number);
      const ended = formatLocalDate(addCalendarDays(year, month, day, -1));
      state.nightStatus = state.nightStatus.map((status) =>
        status.userId === profile.userId && status.sessionId === ended
          ? { ...status, isUp: false, wentUpAt: null }
          : status,
      );
      state.passes = state.passes.filter(
        (pass) => !(pass.passerId === profile.userId && pass.sessionId === ended),
      );
      const doomed = state.conversations
        .filter(
          (conversation) =>
            conversation.sessionId === ended &&
            !conversation.keptPastMorning &&
            (conversation.userA === profile.userId || conversation.userB === profile.userId),
        )
        .map((conversation) => conversation.id);
      state.conversations = state.conversations.filter((conversation) => !doomed.includes(conversation.id));
      state.messages = state.messages.filter((message) => !doomed.includes(message.conversationId));
    } else if (night.sessionId) {
      const bounds = sessionBounds(night.sessionId, profile.timeZone);
      for (const conversation of state.conversations) {
        if (!conversation.keptPastMorning) continue;
        if (conversation.userA !== profile.userId && conversation.userB !== profile.userId) continue;
        conversation.sessionId = night.sessionId;
        conversation.expiresAt = bounds.closesAt.toISOString();
      }
    }
  }
  state.conversations = state.conversations.filter((conversation) => {
    if (conversation.keptPastMorning) return true;
    if (getNightSession(now, conversation.timeZone || "UTC").phase === "closed") return false;
    return new Date(conversation.expiresAt).getTime() > now.getTime();
  });
  const live = new Set(state.conversations.map((conversation) => conversation.id));
  state.messages = state.messages.filter((message) => live.has(message.conversationId));
}

function nightOrThrow(state: PreviewState, userId: string, now: Date) {
  const profile = requireProfile(state, userId);
  const night = getNightSession(now, profile.timeZone);
  if (night.phase !== "open" || !night.sessionId) {
    throw new ApiError(403, "NIGHT_CLOSED", "Doors open at 10.");
  }
  return { profile, night, sessionId: night.sessionId };
}

function listInbox(state: PreviewState, user: UserRecord, now: Date) {
  const { sessionId } = nightOrThrow(state, user.id, now);
  const requests: InboxItem[] = [];
  const conversations: InboxItem[] = [];
  for (const row of state.conversations) {
    if (row.sessionId !== sessionId && !row.keptPastMorning) continue;
    if (row.userA !== user.id && row.userB !== user.id) continue;
    const otherId = row.userA === user.id ? row.userB : row.userA;
    if (blockedEitherWay(state, user.id, otherId)) continue;
    const otherUser = state.users.find((item) => item.id === otherId);
    const other = state.profiles.find((item) => item.userId === otherId);
    if (!otherUser || !other) continue;
    const messages = state.messages.filter((message) => message.conversationId === row.id);
    const last = messages[messages.length - 1];
    const item: InboxItem = {
      id: row.id,
      otherUser: toPublic(other, ageOnDate(otherUser.dateOfBirth, now, other.timeZone), {
        activityLabel: otherActivity(other, now).label,
        onlineNow: otherActivity(other, now).onlineNow,
      }),
      status: row.status,
      lastMessage: last?.body ?? "",
      lastMessageAt: last?.createdAt ?? row.lastMessageAt,
      unreadCount: messages.filter((message) => message.senderId !== user.id && !message.readAt).length,
      expiresAt: row.expiresAt,
      initiatorId: row.initiatorId,
      keptPastMorning: Boolean(row.keptPastMorning),
    };
    if (row.status === "request" && row.initiatorId !== user.id) requests.push(item);
    else conversations.push(item);
  }
  return { requests, conversations };
}

function getMe(state: PreviewState, user: UserRecord, now: Date): MeResponse {
  const profile = requireProfile(state, user.id);
  profile.lastActiveAt = now.toISOString();
  const night = getNightSession(now, profile.timeZone);
  const status =
    night.sessionId != null
      ? state.nightStatus.find((item) => item.userId === user.id && item.sessionId === night.sessionId)
      : null;
  const inbox = night.phase === "open" ? listInbox(state, user, now) : { requests: [], conversations: [] };
  const unreadCount = [...inbox.requests, ...inbox.conversations].reduce((sum, item) => sum + item.unreadCount, 0);
  return {
    id: user.id,
    displayName: profile.displayName,
    age: ageOnDate(user.dateOfBirth, now, profile.timeZone),
    bio: profile.bio,
    gender: profile.gender,
    preferredGenders: profile.preferredGenders,
    minAge: profile.minAge,
    maxAge: profile.maxAge,
    maxDistanceMi: profile.maxDistanceMi,
    timeZone: profile.timeZone,
    photos: profile.photos,
    prompts: profile.prompts ?? [],
    transgenderIdentity: profile.transgenderIdentity,
    transFilterConsent: profile.transFilterConsent,
    includeTransProfiles: profile.includeTransProfiles,
    preferencesComplete: profile.preferencesComplete,
    verificationStatus: profile.verificationStatus,
    verified: profile.verificationStatus === "approved",
    notifyEnabled: profile.notifyEnabled,
    privatePreviews: profile.privatePreviews,
    profileComplete: profile.profileComplete,
    maxIncomingRequestsPerHour: profile.maxIncomingRequestsPerHour ?? null,
    requirePromptReply: Boolean(profile.requirePromptReply),
    tonightVibe: profile.tonightVibe ?? null,
    tonightNote: profile.tonightNote ?? "",
    neighborhood: profile.neighborhood ?? "",
    goingOutTonight: Boolean(profile.goingOutTonight),
    pingAtTen: Boolean(profile.pingAtTen),
    nearbyOnline: nearbyOnlineCount(state, user.id, now),
    goingOutCount: goingOutCount(state, user.id),
    hasLocation: profile.lat != null && profile.lng != null,
    onDanceFloor: Boolean(status?.isUp),
    canJoinDanceFloor: canJoin(profile),
    night,
    unreadCount,
    requestCount: inbox.requests.length,
    onlineNow: activityLabel(profile.lastActiveAt, now).onlineNow,
    activityLabel: activityLabel(profile.lastActiveAt, now).label,
  };
}

function conversationView(state: PreviewState, user: UserRecord, conversationId: string, now: Date): ConversationView {
  nightOrThrow(state, user.id, now);
  const conversation = state.conversations.find((item) => item.id === conversationId);
  if (!conversation || (conversation.userA !== user.id && conversation.userB !== user.id)) {
    throw new ApiError(404, "NOT_FOUND", "Conversation not found.");
  }
  const otherId = conversation.userA === user.id ? conversation.userB : conversation.userA;
  if (blockedEitherWay(state, user.id, otherId)) {
    throw new ApiError(403, "BLOCKED", "This person is unavailable.");
  }
  const otherUser = state.users.find((item) => item.id === otherId);
  const other = state.profiles.find((item) => item.userId === otherId);
  if (!otherUser || !other) throw new ApiError(404, "NOT_FOUND", "Conversation not found.");
  const messages = state.messages.filter((message) => message.conversationId === conversation.id);
  for (const message of messages) {
    if (message.senderId !== user.id && !message.deliveredAt) message.deliveredAt = now.toISOString();
  }
  const myMessages = messages.filter((message) => message.senderId === user.id);
  let canSend = true;
  let restriction: string | null = null;
  if (conversation.status === "request") {
    if (conversation.initiatorId === user.id) {
      canSend = myMessages.length === 0;
      restriction = "You can send one intro until they reply.";
    } else {
      restriction = "Reply to open the conversation.";
    }
  }
  const keptPastMorning = Boolean(conversation.keptPastMorning);
  const canKeep =
    conversation.status === "active" &&
    bothHaveMessaged(state, conversation.id, conversation.userA, conversation.userB) &&
    !keptPastMorning;
  return {
    id: conversation.id,
    status: conversation.status,
    otherUser: toPublic(other, ageOnDate(otherUser.dateOfBirth, now, other.timeZone), {
      activityLabel: otherActivity(other, now).label,
      onlineNow: otherActivity(other, now).onlineNow,
    }),
    initiatorId: conversation.initiatorId,
    expiresAt: conversation.expiresAt,
    serverNow: now.toISOString(),
    canSend,
    restriction: keptPastMorning ? "Kept past 7 a.m." : restriction,
    keptPastMorning,
    canKeep,
    messages: messages.map((message) => ({
      id: message.id,
      senderId: message.senderId,
      body: message.body,
      createdAt: message.createdAt,
      delivery: message.readAt ? "read" : message.deliveredAt ? "delivered" : "sent",
      mine: message.senderId === user.id,
      kind: message.kind === "spot" ? "spot" : "text",
      spot: message.spot,
    })),
  };
}

async function readBody(init?: RequestInit): Promise<Record<string, unknown>> {
  if (!init?.body) return {};
  if (typeof init.body === "string") return JSON.parse(init.body) as Record<string, unknown>;
  return {};
}

export async function previewRequest<T>(path: string, init?: RequestInit): Promise<T> {
  if (typeof window === "undefined") {
    throw new ApiError(500, "NO_WINDOW", "Preview storage is only available in the browser.");
  }
  const method = (init?.method ?? "GET").toUpperCase();
  const url = new URL(path, "https://preview.local");
  const state = loadPreviewState();
  const now = previewNow(state);
  cleanup(state, now);

  const json = async () => readBody(init);

  if (url.pathname === "/api/auth/signup" && method === "POST") {
    const body = await json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const dateOfBirth = String(body.dateOfBirth ?? "");
    const timeZone = isValidTimeZone(String(body.timeZone ?? "")) ? String(body.timeZone) : browserTimeZone();
    if (!email.includes("@") || password.length < 8) {
      throw new ApiError(400, "INVALID_SIGNUP", "Use a valid email and a password of at least 8 characters.");
    }
    if (!parseDateOfBirth(dateOfBirth) || !body.ageConfirmed) {
      throw new ApiError(400, "AGE_GATE", "Confirm you are 18 or older.");
    }
    if (!isAdult(dateOfBirth, now, timeZone)) {
      throw new ApiError(403, "UNDERAGE", "RUUP is for adults 18 and older.");
    }
    if (state.users.some((user) => user.email === email && !user.deletedAt)) {
      throw new ApiError(409, "EMAIL_TAKEN", "That email already has an account.");
    }
    const userId = newId();
    state.users.push({
      id: userId,
      email,
      passwordHash: hashPassword(password),
      dateOfBirth,
      ageConfirmedAt: now.toISOString(),
      createdAt: now.toISOString(),
      deletedAt: null,
    });
    state.profiles.push(emptyProfile(userId, timeZone, now));
    state.sessionUserId = userId;
    persist(state);
    return { ok: true, userId } as T;
  }

  if (url.pathname === "/api/auth/login" && method === "POST") {
    const body = await json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const user = state.users.find((item) => item.email === email && !item.deletedAt && !isDemoId(item.id));
    if (!user || user.passwordHash !== hashPassword(String(body.password ?? ""))) {
      throw new ApiError(401, "INVALID_LOGIN", "Email or password is incorrect.");
    }
    state.sessionUserId = user.id;
    persist(state);
    return { ok: true } as T;
  }

  if (url.pathname === "/api/auth/logout" && method === "POST") {
    state.sessionUserId = null;
    persist(state);
    return { ok: true } as T;
  }

  if (url.pathname === "/api/dev/clock" && method === "GET") {
    return { allowed: true, now: state.clock.now, timeZone: state.clock.timeZone } as T;
  }

  if (url.pathname === "/api/dev/clock" && method === "POST") {
    const body = await json();
    state.clock.now = body.now ? String(body.now) : null;
    state.clock.timeZone = body.timeZone ? String(body.timeZone) : browserTimeZone();
    persist(state);
    return { allowed: true, now: state.clock.now, timeZone: state.clock.timeZone } as T;
  }

  if (url.pathname === "/api/preview/reset" && method === "POST") {
    resetPreviewState();
    return { ok: true } as T;
  }

  if (url.pathname === "/api/preview/demo" && method === "POST") {
    const timeZone = browserTimeZone();
    const parts = getZonedParts(new Date(), timeZone);
    const nightNow = zonedLocalToUtc(timeZone, parts.year, parts.month, parts.day, 23, 30, 0);
    const current = previewNow(state);
    const night = getNightSession(current, timeZone);
    if (night.phase !== "open") {
      state.clock.now = nightNow.toISOString();
      state.clock.timeZone = timeZone;
    } else if (!state.clock.now) {
      state.clock.now = nightNow.toISOString();
      state.clock.timeZone = timeZone;
    }
    const demoNow = previewNow(state);
    cleanup(state, demoNow);
    prepareDemoSession(state, demoNow, timeZone);
    persist(state);
    return { ok: true, userId: DEMO_GUEST_ID } as T;
  }

  if (url.pathname === "/api/preview/clock" && method === "POST") {
    const body = await json();
    const timeZone = browserTimeZone();
    const parts = getZonedParts(new Date(), timeZone);
    const mode = String(body.mode ?? "");
    let next: Date | null = null;
    if (mode === "night") next = zonedLocalToUtc(timeZone, parts.year, parts.month, parts.day, 23, 30, 0);
    if (mode === "day") next = zonedLocalToUtc(timeZone, parts.year, parts.month, parts.day, 14, 0, 0);
    if (mode === "reset") {
      const morning = parts.hour < 7 ? parts : addCalendarDays(parts.year, parts.month, parts.day, 1);
      next = zonedLocalToUtc(timeZone, morning.year, morning.month, morning.day, 7, 5, 0);
    }
    if (mode === "real") next = null;
    state.clock.now = next ? next.toISOString() : null;
    state.clock.timeZone = timeZone;
    cleanup(state, previewNow(state));
    persist(state);
    return { ok: true, now: state.clock.now } as T;
  }

  const user = requireUser(state);

  if (url.pathname === "/api/me" && method === "GET") {
    const me = getMe(state, user, now);
    persist(state);
    return me as T;
  }

  if (url.pathname === "/api/heartbeat" && method === "POST") {
    const profile = requireProfile(state, user.id);
    profile.lastActiveAt = now.toISOString();
    persist(state);
    return { ok: true, activityLabel: activityLabel(profile.lastActiveAt, now).label } as T;
  }

  if (url.pathname === "/api/profile" && method === "PATCH") {
    const body = await json();
    const profile = requireProfile(state, user.id);
    const displayName = String(body.displayName ?? profile.displayName).trim();
    const bio = String(body.bio ?? profile.bio).trim();
    if (displayName && (displayName.length < 2 || displayName.length > 32)) {
      throw new ApiError(400, "INVALID_NAME", "Display name must be 2 to 32 characters.");
    }
    if (bio.length > 180) throw new ApiError(400, "INVALID_BIO", "Keep your bio under 180 characters.");
    profile.displayName = displayName || profile.displayName;
    profile.bio = bio;
    if (body.gender) profile.gender = body.gender as Gender;
    if (body.timeZone && isValidTimeZone(String(body.timeZone))) profile.timeZone = String(body.timeZone);
    if (Array.isArray(body.prompts)) {
      profile.prompts = (body.prompts as ProfilePrompt[])
        .map((item) => ({ prompt: String(item.prompt ?? "").trim(), answer: String(item.answer ?? "").trim() }))
        .filter((item) => item.prompt && item.answer)
        .slice(0, 3);
    }
    if (body.transgenderIdentity) profile.transgenderIdentity = normalizeTransIdentity(body.transgenderIdentity);
    if (typeof body.transFilterConsent === "boolean") profile.transFilterConsent = body.transFilterConsent;
    if (typeof body.notifyEnabled === "boolean") profile.notifyEnabled = body.notifyEnabled;
    if (typeof body.privatePreviews === "boolean") profile.privatePreviews = body.privatePreviews;
    if (typeof body.pingAtTen === "boolean") profile.pingAtTen = body.pingAtTen;
    if (typeof body.neighborhood === "string") {
      const neighborhood = body.neighborhood.trim();
      if (neighborhood.length > 40) throw new ApiError(400, "INVALID_NEIGHBORHOOD", "Keep the neighborhood under 40 characters.");
      profile.neighborhood = neighborhood;
    }
    if ("tonightVibe" in body) profile.tonightVibe = normalizeVibe(body.tonightVibe);
    if (typeof body.tonightNote === "string") {
      const note = body.tonightNote.trim();
      if (note.length > 60) throw new ApiError(400, "INVALID_NOTE", "Keep tonight's note under 60 characters.");
      profile.tonightNote = note;
    }
    profile.profileComplete = profile.displayName.length >= 2 && profile.photos.length > 0;
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname === "/api/preferences" && method === "PATCH") {
    const body = await json();
    const profile = requireProfile(state, user.id);
    const preferred = body.preferredGenders ? normalizeGenders(body.preferredGenders) : profile.preferredGenders;
    if (!preferred.length) throw new ApiError(400, "INVALID_PREFS", "Choose at least one gender you want to meet.");
    profile.preferredGenders = preferred;
    profile.minAge = Math.max(18, Math.min(99, Number(body.minAge ?? profile.minAge)));
    profile.maxAge = Math.max(profile.minAge, Math.min(99, Number(body.maxAge ?? profile.maxAge)));
    profile.maxDistanceMi = Math.max(1, Math.min(50, Number(body.maxDistanceMi ?? profile.maxDistanceMi)));
    if (typeof body.includeTransProfiles === "boolean") profile.includeTransProfiles = body.includeTransProfiles;
    if (body.maxIncomingRequestsPerHour === null || body.maxIncomingRequestsPerHour === "unlimited") {
      profile.maxIncomingRequestsPerHour = null;
    } else if (body.maxIncomingRequestsPerHour != null) {
      const limit = Number(body.maxIncomingRequestsPerHour);
      if (limit === 5 || limit === 10) profile.maxIncomingRequestsPerHour = limit;
      else if (limit === 0) profile.maxIncomingRequestsPerHour = null;
    }
    if (typeof body.requirePromptReply === "boolean") profile.requirePromptReply = body.requirePromptReply;
    profile.preferencesComplete = true;
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname === "/api/photos" && method === "POST") {
    const profile = requireProfile(state, user.id);
    if (!(init?.body instanceof FormData)) throw new ApiError(400, "INVALID_PHOTO", "Choose a photo to upload.");
    const file = init.body.get("photo");
    if (!(file instanceof File)) throw new ApiError(400, "INVALID_PHOTO", "Choose a photo to upload.");
    const dataUrl = await compressImageFile(file);
    const slotRaw = init.body.get("slot");
    const slot = slotRaw == null || slotRaw === "" ? null : Number(slotRaw);
    if (slot != null && Number.isInteger(slot) && slot >= 0 && slot < MAX_PHOTOS) {
      const next = [...profile.photos];
      if (slot < next.length) next[slot] = dataUrl;
      else if (next.length < MAX_PHOTOS) next.push(dataUrl);
      else throw new ApiError(400, "PHOTO_LIMIT", "You can add up to 5 photos.");
      profile.photos = next;
    } else {
      if (profile.photos.length >= MAX_PHOTOS) throw new ApiError(400, "PHOTO_LIMIT", "You can add up to 5 photos.");
      profile.photos = [...profile.photos, dataUrl];
    }
    profile.profileComplete = profile.displayName.length >= 2 && profile.photos.length > 0;
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname === "/api/photos/starters" && method === "POST") {
    const profile = requireProfile(state, user.id);
    profile.photos = starterPortraits(profile.displayName || "R");
    profile.profileComplete = profile.displayName.length >= 2 && profile.photos.length > 0;
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname.startsWith("/api/photos/") && method === "DELETE") {
    const photo = decodeURIComponent(url.pathname.slice("/api/photos/".length));
    const profile = requireProfile(state, user.id);
    profile.photos = profile.photos.filter((item) => item !== photo);
    profile.profileComplete = profile.displayName.length >= 2 && profile.photos.length > 0;
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname === "/api/location" && method === "POST") {
    const body = await json();
    const profile = requireProfile(state, user.id);
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new ApiError(400, "INVALID_LOCATION", "Location could not be read.");
    }
    profile.lat = lat;
    profile.lng = lng;
    profile.locationUpdatedAt = now.toISOString();
    if (body.timeZone && isValidTimeZone(String(body.timeZone))) profile.timeZone = String(body.timeZone);
    persist(state);
    return { ok: true } as T;
  }

  if (url.pathname === "/api/verification" && method === "GET") {
    const profile = requireProfile(state, user.id);
    return {
      verificationStatus: profile.verificationStatus,
      verified: profile.verificationStatus === "approved",
      canSimulate: true,
      provider: "browser-preview-simulation",
      message:
        profile.verificationStatus === "approved"
          ? "Browser preview simulation succeeded. This is not a live identity check and does not guarantee there are no fake profiles."
          : "Browser preview simulation of selfie verification. This does not guarantee there are no fake profiles.",
    } as T;
  }

  if (url.pathname === "/api/verification" && method === "POST") {
    const profile = requireProfile(state, user.id);
    if (profile.photos.length < 1) throw new ApiError(400, "PHOTO_REQUIRED", "Add a clear face photo before verification.");
    profile.verificationStatus = "pending";
    profile.verificationUpdatedAt = now.toISOString();
    persist(state);
    return {
      status: "pending",
      provider: "browser-preview-simulation",
      simulation: true,
      message:
        "Browser preview simulation. This is not a live identity check and does not guarantee there are no fake profiles.",
      verificationStatus: "pending",
      canSimulate: true,
    } as T;
  }

  if (url.pathname === "/api/verification/simulate" && method === "POST") {
    const body = await json();
    const profile = requireProfile(state, user.id);
    const outcome = String(body.outcome ?? "approved");
    profile.verificationStatus =
      outcome === "failed" || outcome === "retry" || outcome === "pending" || outcome === "approved"
        ? outcome
        : "approved";
    profile.verificationUpdatedAt = now.toISOString();
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname === "/api/pulse" && method === "GET") {
    persist(state);
    return {
      nearbyOnline: nearbyOnlineCount(state, user.id, now),
      goingOutCount: goingOutCount(state, user.id),
      goingOutTonight: Boolean(requireProfile(state, user.id).goingOutTonight),
    } as T;
  }

  if (url.pathname === "/api/rsvp" && method === "POST") {
    const body = await json();
    const profile = requireProfile(state, user.id);
    if (typeof body.goingOutTonight === "boolean") profile.goingOutTonight = body.goingOutTonight;
    if ("tonightVibe" in body) profile.tonightVibe = normalizeVibe(body.tonightVibe);
    if (typeof body.tonightNote === "string") {
      const note = body.tonightNote.trim();
      if (note.length > 60) throw new ApiError(400, "INVALID_NOTE", "Keep tonight's note under 60 characters.");
      profile.tonightNote = note;
    }
    if (typeof body.pingAtTen === "boolean") profile.pingAtTen = body.pingAtTen;
    persist(state);
    return getMe(state, user, now) as T;
  }

  if ((url.pathname === "/api/dance/join" || url.pathname === "/api/night/up") && method === "POST") {
    const body = await json();
    if (url.pathname === "/api/dance/join") body.isUp = true;
    if (url.pathname === "/api/night/up" && body.isUp === false) {
      return previewRequest<T>("/api/dance/leave", { method: "POST" });
    }
    const { profile, sessionId } = nightOrThrow(state, user.id, now);
    if (profile.verificationStatus !== "approved") {
      throw new ApiError(403, "UNVERIFIED", "Finish verification before joining the dance floor.");
    }
    if (!profile.profileComplete) throw new ApiError(400, "PROFILE_INCOMPLETE", "Add a name and at least one face photo first.");
    if (!profile.preferencesComplete) throw new ApiError(400, "PREFS_REQUIRED", "Set your standards before joining the dance floor.");
    if (profile.lat == null || profile.lng == null) {
      profile.lat = 40.73;
      profile.lng = -73.99;
      profile.locationUpdatedAt = now.toISOString();
    }
    if ("tonightVibe" in body) profile.tonightVibe = normalizeVibe(body.tonightVibe) ?? profile.tonightVibe;
    if (typeof body.tonightNote === "string") {
      const note = body.tonightNote.trim();
      if (note.length > 60) throw new ApiError(400, "INVALID_NOTE", "Keep tonight's note under 60 characters.");
      profile.tonightNote = note;
    }
    profile.goingOutTonight = true;
    const existing = state.nightStatus.find((item) => item.userId === user.id && item.sessionId === sessionId);
    if (existing) {
      existing.isUp = true;
      existing.wentUpAt = now.toISOString();
    } else {
      state.nightStatus.push({ userId: user.id, sessionId, isUp: true, wentUpAt: now.toISOString() });
    }
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname === "/api/dance/leave" && method === "POST") {
    const profile = requireProfile(state, user.id);
    const night = getNightSession(now, profile.timeZone);
    if (night.sessionId) {
      const existing = state.nightStatus.find((item) => item.userId === user.id && item.sessionId === night.sessionId);
      if (existing) {
        existing.isUp = false;
        existing.wentUpAt = null;
      }
      const doomed = state.conversations
        .filter(
          (conversation) =>
            conversation.sessionId === night.sessionId &&
            (conversation.userA === user.id || conversation.userB === user.id),
        )
        .map((conversation) => conversation.id);
      state.conversations = state.conversations.filter((conversation) => !doomed.includes(conversation.id));
      state.messages = state.messages.filter((message) => !doomed.includes(message.conversationId));
    }
    persist(state);
    return getMe(state, user, now) as T;
  }

  if (url.pathname === "/api/discover" && method === "GET") {
    const { profile, sessionId } = nightOrThrow(state, user.id, now);
    const status = state.nightStatus.find((item) => item.userId === user.id && item.sessionId === sessionId);
    if (!status?.isUp) throw new ApiError(403, "NOT_UP", "Join the dance floor to see who is nearby.");
    if (profile.verificationStatus !== "approved") {
      throw new ApiError(403, "UNVERIFIED", "Finish verification before joining the dance floor.");
    }
    const myAge = ageOnDate(user.dateOfBirth, now, profile.timeZone);
    const passed = new Set(
      state.passes.filter((pass) => pass.passerId === user.id && pass.sessionId === sessionId).map((pass) => pass.passedId),
    );
    const people: PublicProfile[] = [];
    for (const other of state.profiles) {
      if (!isDemoId(other.userId) || passed.has(other.userId) || blockedEitherWay(state, user.id, other.userId)) continue;
      const otherUser = state.users.find((item) => item.id === other.userId);
      if (!otherUser) continue;
      const otherAge = ageOnDate(otherUser.dateOfBirth, now, profile.timeZone);
      if (!mutuallyCompatible(profile, other, myAge, otherAge)) continue;
      if (otherAge < profile.minAge || otherAge > profile.maxAge) continue;
      const demo = demoPerson(other.userId);
      const minutesAgo = demo?.minutesAgo ?? 0;
      const lastActiveAt = new Date(now.getTime() - minutesAgo * 60 * 1000).toISOString();
      people.push(
        toPublic(other, otherAge, {
          activityLabel: activityLabel(lastActiveAt, now).label,
          onlineNow: activityLabel(lastActiveAt, now).onlineNow,
          distanceLabel: demo?.distanceLabel ?? "Nearby",
        }),
      );
    }
    const labeled = people.map((person) => ({
      ...person,
      fictional: true,
    }));
    const lastPass = [...state.passes]
      .filter((pass) => pass.passerId === user.id && pass.sessionId === sessionId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    persist(state);
    return {
      people: labeled,
      emptyReason: labeled.length ? null : "nobody",
      canUndo: Boolean(lastPass),
    } as T;
  }

  if (url.pathname.startsWith("/api/profiles/") && method === "GET") {
    const otherId = decodeURIComponent(url.pathname.slice("/api/profiles/".length));
    const { profile, sessionId } = nightOrThrow(state, user.id, now);
    const status = state.nightStatus.find((item) => item.userId === user.id && item.sessionId === sessionId);
    if (!status?.isUp) throw new ApiError(403, "NOT_UP", "Join the dance floor to see who is nearby.");
    if (blockedEitherWay(state, user.id, otherId)) throw new ApiError(403, "BLOCKED", "This person is unavailable.");
    const other = state.profiles.find((item) => item.userId === otherId);
    const otherUser = state.users.find((item) => item.id === otherId);
    if (!other || !otherUser) throw new ApiError(404, "NOT_FOUND", "Profile not found.");
    const demo = demoPerson(otherId);
    const minutesAgo = demo?.minutesAgo ?? 0;
    const lastActiveAt = new Date(now.getTime() - minutesAgo * 60 * 1000).toISOString();
    persist(state);
    return toPublic(other, ageOnDate(otherUser.dateOfBirth, now, profile.timeZone), {
      distanceLabel: demo?.distanceLabel ?? "< 0.5 mi",
      activityLabel: activityLabel(lastActiveAt, now).label,
      onlineNow: activityLabel(lastActiveAt, now).onlineNow,
      fictional: isDemoId(otherId),
    }) as T;
  }

  if (url.pathname === "/api/passes" && method === "POST") {
    const body = await json();
    const { sessionId } = nightOrThrow(state, user.id, now);
    const otherId = String(body.userId ?? "");
    state.passes = state.passes.filter(
      (pass) => !(pass.passerId === user.id && pass.passedId === otherId && pass.sessionId === sessionId),
    );
    state.passes.push({ passerId: user.id, passedId: otherId, sessionId, createdAt: now.toISOString() });
    persist(state);
    return { ok: true, canUndo: true } as T;
  }

  if (url.pathname === "/api/passes/undo" && method === "POST") {
    const { sessionId } = nightOrThrow(state, user.id, now);
    const mine = state.passes
      .filter((pass) => pass.passerId === user.id && pass.sessionId === sessionId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const last = mine[0];
    if (last) {
      state.passes = state.passes.filter(
        (pass) => !(pass.passerId === last.passerId && pass.passedId === last.passedId && pass.sessionId === last.sessionId),
      );
    }
    persist(state);
    return { ok: true, restoredId: last?.passedId ?? null } as T;
  }

  if (url.pathname === "/api/conversations" && method === "POST") {
    const body = await json();
    const text = String(body.body ?? "").trim();
    const recipientId = String(body.recipientId ?? "");
    if (!text) throw new ApiError(400, "EMPTY_MESSAGE", "Write a short intro.");
    if (text.length > INTRO_MAX) throw new ApiError(400, "INTRO_TOO_LONG", "Keep the first message under 280 characters.");
    const { profile, sessionId } = nightOrThrow(state, user.id, now);
    const status = state.nightStatus.find((item) => item.userId === user.id && item.sessionId === sessionId);
    if (!status?.isUp) throw new ApiError(403, "NOT_UP", "Join the dance floor to send a message.");
    if (blockedEitherWay(state, user.id, recipientId)) throw new ApiError(403, "BLOCKED", "This person is unavailable.");
    const existing = state.conversations.find((conversation) => {
      const [a, b] = pairKey(user.id, recipientId);
      return conversation.sessionId === sessionId && conversation.userA === a && conversation.userB === b;
    });
    if (existing) return conversationView(state, user, existing.id, now) as T;
    const recipient = state.profiles.find((item) => item.userId === recipientId);
    if (recipient?.requirePromptReply) {
      const promptReply = String(body.promptReply ?? "").trim();
      const prompts = recipient.prompts ?? [];
      if (prompts.length && !prompts.some((item) => item.prompt === promptReply)) {
        throw new ApiError(400, "PROMPT_REPLY_REQUIRED", "Reply to one of their prompts to send a request.");
      }
    }
    const hourAgo = now.getTime() - 60 * 60 * 1000;
    const incomingLimit = recipient?.maxIncomingRequestsPerHour ?? null;
    if (incomingLimit != null) {
      const recentIncoming = state.conversations.filter((conversation) => {
        if (conversation.initiatorId === recipientId) return false;
        if (conversation.userA !== recipientId && conversation.userB !== recipientId) return false;
        return new Date(conversation.createdAt).getTime() >= hourAgo;
      }).length;
      if (recentIncoming >= incomingLimit) {
        throw new ApiError(429, "INCOMING_LIMIT", "This person is not taking more requests right now.");
      }
    }
    const used = state.limits.find((item) => item.userId === user.id && item.sessionId === sessionId)?.newConversations ?? 0;
    if (used >= NIGHT_LIMIT) throw new ApiError(429, "RATE_LIMIT", "You have reached tonight's new conversation limit.");
    const [userA, userB] = pairKey(user.id, recipientId);
    const conversationId = newId();
    const bounds = sessionBounds(sessionId, profile.timeZone);
    state.conversations.push({
      id: conversationId,
      sessionId,
      userA,
      userB,
      initiatorId: user.id,
      status: "request",
      timeZone: profile.timeZone,
      createdAt: now.toISOString(),
      expiresAt: bounds.closesAt.toISOString(),
      lastMessageAt: now.toISOString(),
      keptPastMorning: false,
      keepRequestedBy: [],
    });
    state.messages.push({
      id: newId(),
      conversationId,
      senderId: user.id,
      body: text,
      createdAt: now.toISOString(),
      deliveredAt: null,
      readAt: null,
    });
    const limit = state.limits.find((item) => item.userId === user.id && item.sessionId === sessionId);
    if (limit) limit.newConversations += 1;
    else state.limits.push({ userId: user.id, sessionId, newConversations: 1 });
    persist(state);
    return conversationView(state, user, conversationId, now) as T;
  }

  if (url.pathname === "/api/inbox" && method === "GET") {
    const inbox = listInbox(state, user, now);
    persist(state);
    return inbox as T;
  }

  const conversationMatch = url.pathname.match(/^\/api\/conversations\/([^/]+)(?:\/(messages|read|dismiss|simulate-reply|keep))?$/);
  if (conversationMatch) {
    const conversationId = decodeURIComponent(conversationMatch[1]);
    const action = conversationMatch[2];
    if (!action && method === "GET") {
      const view = conversationView(state, user, conversationId, now);
      persist(state);
      return view as T;
    }
    if (action === "read" && method === "POST") {
      for (const message of state.messages) {
        if (message.conversationId === conversationId && message.senderId !== user.id) {
          message.readAt = now.toISOString();
          message.deliveredAt = message.deliveredAt ?? now.toISOString();
        }
      }
      persist(state);
      return { ok: true } as T;
    }
    if (action === "keep" && method === "POST") {
      const conversation = state.conversations.find((item) => item.id === conversationId);
      if (!conversation || (conversation.userA !== user.id && conversation.userB !== user.id)) {
        throw new ApiError(404, "NOT_FOUND", "Conversation not found.");
      }
      if (conversation.status !== "active" || !bothHaveMessaged(state, conversation.id, conversation.userA, conversation.userB)) {
        throw new ApiError(400, "KEEP_UNAVAILABLE", "Keep past 7 a.m. opens after both people have messaged.");
      }
      const requested = new Set(conversation.keepRequestedBy ?? []);
      requested.add(user.id);
      const otherId = conversation.userA === user.id ? conversation.userB : conversation.userA;
      if (isDemoId(otherId)) requested.add(otherId);
      conversation.keepRequestedBy = [...requested];
      if (requested.has(conversation.userA) && requested.has(conversation.userB)) {
        conversation.keptPastMorning = true;
      }
      persist(state);
      return conversationView(state, user, conversationId, now) as T;
    }
    if (action === "dismiss" && method === "POST") {
      const conversation = state.conversations.find((item) => item.id === conversationId);
      if (!conversation || conversation.initiatorId === user.id) {
        throw new ApiError(403, "CANNOT_DISMISS", "Only the recipient can dismiss a request.");
      }
      state.conversations = state.conversations.filter((item) => item.id !== conversationId);
      state.messages = state.messages.filter((item) => item.conversationId !== conversationId);
      persist(state);
      return { ok: true } as T;
    }
    if (action === "messages" && method === "POST") {
      const body = await json();
      const conversation = state.conversations.find((item) => item.id === conversationId);
      if (!conversation) throw new ApiError(404, "NOT_FOUND", "Conversation not found.");
      if (conversation.status === "request" && conversation.initiatorId === user.id) {
        throw new ApiError(403, "INTRO_LIMIT", "You can send only one intro until they reply.");
      }
      const otherId = conversation.userA === user.id ? conversation.userB : conversation.userA;
      const other = state.profiles.find((item) => item.userId === otherId);
      const spot = readSpot(body, other?.neighborhood || requireProfile(state, user.id).neighborhood || "nearby");
      const spotReply = body.spotReply && typeof body.spotReply === "object" ? (body.spotReply as Record<string, unknown>) : null;
      if (spotReply) {
        const messageId = String(spotReply.messageId ?? "");
        const response = String(spotReply.response ?? "");
        const invite = state.messages.find((message) => message.id === messageId && message.conversationId === conversationId);
        if (!invite?.spot || invite.senderId === user.id) {
          throw new ApiError(400, "SPOT_REPLY", "That spot invite is unavailable.");
        }
        if (response !== "in" && response !== "another") {
          throw new ApiError(400, "SPOT_REPLY", "Choose I'm in or Pick another.");
        }
        invite.spot.status = response;
        if (conversation.status === "request") conversation.status = "active";
        state.messages.push({
          id: newId(),
          conversationId,
          senderId: user.id,
          body: response === "in" ? "I'm in." : "Let's pick another spot.",
          createdAt: now.toISOString(),
          deliveredAt: null,
          readAt: null,
          kind: "text",
        });
        conversation.lastMessageAt = now.toISOString();
        persist(state);
        return conversationView(state, user, conversationId, now) as T;
      }
      if (spot) {
        if (conversation.status !== "active") {
          throw new ApiError(403, "SPOT_LOCKED", "Pick a spot after the chat is open.");
        }
        state.messages.push({
          id: newId(),
          conversationId,
          senderId: user.id,
          body: spotBody(spot),
          createdAt: now.toISOString(),
          deliveredAt: null,
          readAt: null,
          kind: "spot",
          spot,
        });
        conversation.lastMessageAt = now.toISOString();
        persist(state);
        return conversationView(state, user, conversationId, now) as T;
      }
      const text = String(body.body ?? "").trim();
      if (!text) throw new ApiError(400, "EMPTY_MESSAGE", "Write a message.");
      if (text.length > MESSAGE_MAX) throw new ApiError(400, "MESSAGE_TOO_LONG", "Keep messages under 1000 characters.");
      if (conversation.status === "request") conversation.status = "active";
      state.messages.push({
        id: newId(),
        conversationId,
        senderId: user.id,
        body: text,
        createdAt: now.toISOString(),
        deliveredAt: null,
        readAt: null,
        kind: "text",
      });
      conversation.lastMessageAt = now.toISOString();
      persist(state);
      return conversationView(state, user, conversationId, now) as T;
    }
    if (action === "simulate-reply" && method === "POST") {
      const conversation = state.conversations.find((item) => item.id === conversationId);
      if (!conversation) throw new ApiError(404, "NOT_FOUND", "Conversation not found.");
      const otherId = conversation.userA === user.id ? conversation.userB : conversation.userA;
      const thread = state.messages.filter((message) => message.conversationId === conversationId);
      const last = thread[thread.length - 1];
      const priorCount = thread.length;
      conversation.status = "active";
      let reply = demoReply(otherId, priorCount);
      if (last?.kind === "spot" && last.spot && last.senderId === user.id) {
        last.spot.status = "in";
        reply = `I'm in. ${last.spot.name} works.`;
      }
      state.messages.push({
        id: newId(),
        conversationId,
        senderId: otherId,
        body: reply,
        createdAt: now.toISOString(),
        deliveredAt: now.toISOString(),
        readAt: null,
        kind: "text",
      });
      conversation.lastMessageAt = now.toISOString();
      persist(state);
      return conversationView(state, user, conversationId, now) as T;
    }
  }

  if (url.pathname === "/api/block" && method === "POST") {
    const body = await json();
    const otherId = String(body.userId ?? "");
    if (!otherId || otherId === user.id) throw new ApiError(400, "INVALID_BLOCK", "You cannot block yourself.");
    if (!state.blocks.some((block) => block.blockerId === user.id && block.blockedId === otherId)) {
      state.blocks.push({ blockerId: user.id, blockedId: otherId, createdAt: now.toISOString() });
    }
    const doomed = state.conversations
      .filter(
        (conversation) =>
          (conversation.userA === user.id && conversation.userB === otherId) ||
          (conversation.userB === user.id && conversation.userA === otherId),
      )
      .map((conversation) => conversation.id);
    state.conversations = state.conversations.filter((conversation) => !doomed.includes(conversation.id));
    state.messages = state.messages.filter((message) => !doomed.includes(message.conversationId));
    persist(state);
    return { ok: true } as T;
  }

  if (url.pathname === "/api/report" && method === "POST") {
    const body = await json();
    const id = newId();
    state.reports.push({
      id,
      reporterId: user.id,
      reportedId: String(body.reportedId ?? ""),
      reason: String(body.reason ?? "unspecified"),
      details: String(body.details ?? ""),
      evidenceJson: JSON.stringify({ preview: true, capturedAt: now.toISOString() }),
      createdAt: now.toISOString(),
      retainUntil: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    });
    persist(state);
    return {
      id,
      retainUntil: state.reports[state.reports.length - 1].retainUntil,
      notice: "Report saved in this browser preview.",
      retentionDays: 90,
    } as T;
  }

  if (url.pathname === "/api/account" && method === "DELETE") {
    const profile = state.profiles.find((item) => item.userId === user.id);
    if (profile) profile.photos = [];
    state.conversations = state.conversations.filter(
      (conversation) => conversation.userA !== user.id && conversation.userB !== user.id,
    );
    user.deletedAt = now.toISOString();
    state.sessionUserId = null;
    persist(state);
    return { ok: true } as T;
  }

  throw new ApiError(404, "NOT_FOUND", "That preview action is unavailable.");
}

export function previewClockMode(): "night" | "day" | "reset" | "real" {
  const state = loadPreviewState();
  if (!state.clock.now) return "real";
  const now = previewNow(state);
  const tz = state.clock.timeZone || browserTimeZone();
  const hour = getZonedParts(now, tz).hour;
  if (hour >= 22 || hour < 7) return hour === 7 ? "reset" : "night";
  if (hour === 7) return "reset";
  return "day";
}
