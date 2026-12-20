import {
  INTRO_MAX_CHARS,
  MAX_PHOTOS,
  MESSAGE_MAX_CHARS,
  PHOTO_MAX_BYTES,
  newConversationsPerNight,
  reportRetentionDays,
} from "./config";
import { ageOnDate, isAdult, parseDateOfBirth } from "./age";
import { activityLabel, formatDistanceLabel, haversineMiles } from "./distance";
import { publishMany } from "./events";
import { HttpError } from "./http";
import { hashPassword, verifyPassword, createLoginSession } from "./auth";
import { newId, pairKey } from "./ids";
import { addCalendarDays, formatLocalDate, getNightSession, isValidTimeZone, sessionBounds } from "./night";
import { mutuallyCompatible, normalizeGenders, normalizeTransIdentity } from "./prefs";
import { canSimulateVerification, getVerificationProvider } from "./verification";
import { getStore } from "./store";
import type {
  ConversationView,
  Gender,
  InboxItem,
  MeResponse,
  ProfilePrompt,
  ProfileRecord,
  PublicProfile,
  TransIdentity,
  UserRecord,
} from "./types";

function publicPhotoUrl(id: string): string {
  return `/api/photos/${id}`;
}

function toPublicProfile(
  profile: ProfileRecord,
  age: number,
  extras?: Partial<PublicProfile>,
): PublicProfile {
  return {
    id: profile.userId,
    displayName: profile.displayName,
    age,
    bio: profile.bio,
    gender: profile.gender,
    photos: profile.photos.map(publicPhotoUrl),
    prompts: profile.prompts ?? [],
    verified: profile.verificationStatus === "approved",
    ...extras,
  };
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
  };
}

function canJoin(profile: ProfileRecord): boolean {
  return (
    profile.profileComplete &&
    profile.preferencesComplete &&
    profile.verificationStatus === "approved" &&
    profile.lat != null &&
    profile.lng != null
  );
}

async function requireProfile(userId: string): Promise<ProfileRecord> {
  const profile = await getStore().getProfile(userId);
  if (!profile) throw new HttpError(400, "PROFILE_REQUIRED", "Finish your profile first.");
  return profile;
}

async function touchActive(profile: ProfileRecord, now: Date): Promise<ProfileRecord> {
  const next = { ...profile, lastActiveAt: now.toISOString() };
  await getStore().upsertProfile(next);
  return next;
}

export async function cleanupExpired(now: Date): Promise<void> {
  const store = getStore();
  await store.expireNight(now.toISOString());
  await store.purgeExpiredReports(now.toISOString());
  const profiles = await store.listProfiles();
  for (const profile of profiles) {
    const night = getNightSession(now, profile.timeZone);
    if (night.phase === "closed") {
      const [year, month, day] = night.localDate.split("-").map(Number);
      const previous = addCalendarDays(year, month, day, -1);
      const endedSessionId = formatLocalDate(previous);
      const status = await store.getNightStatus(profile.userId, endedSessionId);
      if (status?.isUp) {
        await store.setNightStatus({ ...status, isUp: false, wentUpAt: null });
      }
      await store.clearPassesForUser(profile.userId, endedSessionId);
      const conversations = await store.listConversationsForUser(profile.userId);
      for (const conversation of conversations) {
        if (conversation.sessionId === endedSessionId) {
          await store.deleteConversation(conversation.id);
        }
      }
    } else if (night.sessionId) {
      await store.clearNightStatusBefore(night.sessionId);
      await store.clearPassesForUserBefore(profile.userId, night.sessionId);
    }
  }
}

async function nightContext(userId: string, now: Date) {
  await cleanupExpired(now);
  const profile = await requireProfile(userId);
  const night = getNightSession(now, profile.timeZone);
  return { profile, night };
}

async function requireOpenNight(userId: string, now: Date) {
  const ctx = await nightContext(userId, now);
  if (ctx.night.phase !== "open" || !ctx.night.sessionId) {
    throw new HttpError(403, "NIGHT_CLOSED", "Doors open at 10.");
  }
  return { ...ctx, sessionId: ctx.night.sessionId };
}

export async function signup(input: {
  email: string;
  password: string;
  dateOfBirth: string;
  ageConfirmed: boolean;
  timeZone: string;
  now: Date;
}): Promise<{ token: string; userId: string }> {
  const email = input.email.trim().toLowerCase();
  if (!email.includes("@") || input.password.length < 8) {
    throw new HttpError(400, "INVALID_SIGNUP", "Use a valid email and a password of at least 8 characters.");
  }
  if (!input.ageConfirmed) {
    throw new HttpError(400, "AGE_GATE", "Confirm that you are 18 or older.");
  }
  if (!parseDateOfBirth(input.dateOfBirth)) {
    throw new HttpError(400, "INVALID_DOB", "Enter a valid date of birth.");
  }
  const timeZone = isValidTimeZone(input.timeZone) ? input.timeZone : "UTC";
  if (!isAdult(input.dateOfBirth, input.now, timeZone)) {
    throw new HttpError(403, "UNDERAGE", "RUUP is only for adults 18 and older.");
  }
  const store = getStore();
  if (await store.getUserByEmail(email)) {
    throw new HttpError(409, "EMAIL_TAKEN", "That email already has an account.");
  }
  const userId = newId();
  await store.createUser({
    id: userId,
    email,
    passwordHash: await hashPassword(input.password),
    dateOfBirth: input.dateOfBirth,
    ageConfirmedAt: input.now.toISOString(),
    createdAt: input.now.toISOString(),
    deletedAt: null,
  });
  await store.upsertProfile(emptyProfile(userId, timeZone, input.now));
  const token = await createLoginSession(userId, input.now);
  return { token, userId };
}

export async function login(input: {
  email: string;
  password: string;
  now: Date;
}): Promise<{ token: string }> {
  const user = await getStore().getUserByEmail(input.email.trim().toLowerCase());
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new HttpError(401, "INVALID_LOGIN", "Email or password is incorrect.");
  }
  return { token: await createLoginSession(user.id, input.now) };
}

export async function logout(token: string | null): Promise<void> {
  if (!token) return;
  const { hashToken } = await import("./ids");
  await getStore().deleteSessionByTokenHash(hashToken(token));
}

export async function getMe(user: UserRecord, now: Date): Promise<MeResponse> {
  await cleanupExpired(now);
  const store = getStore();
  const profile = await requireProfile(user.id);
  await touchActive(profile, now);
  const night = getNightSession(now, profile.timeZone);
  const status =
    night.sessionId != null ? await store.getNightStatus(user.id, night.sessionId) : null;
  const inbox = night.phase === "open" ? await listInbox(user, now) : { requests: [], conversations: [] };
  const unreadCount = [...inbox.requests, ...inbox.conversations].reduce(
    (sum, item) => sum + item.unreadCount,
    0,
  );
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
    photos: profile.photos.map(publicPhotoUrl),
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

export async function updateProfile(
  user: UserRecord,
  now: Date,
  patch: {
    displayName?: string;
    bio?: string;
    gender?: Gender;
    preferredGenders?: Gender[];
    minAge?: number;
    maxAge?: number;
    maxDistanceMi?: number;
    timeZone?: string;
    notifyEnabled?: boolean;
    privatePreviews?: boolean;
    prompts?: ProfilePrompt[];
    transgenderIdentity?: TransIdentity;
    transFilterConsent?: boolean;
  },
): Promise<MeResponse> {
  const store = getStore();
  const profile = await requireProfile(user.id);
  const displayName = (patch.displayName ?? profile.displayName).trim();
  const bio = (patch.bio ?? profile.bio).trim();
  const gender = patch.gender ?? profile.gender;
  const timeZone =
    patch.timeZone && isValidTimeZone(patch.timeZone) ? patch.timeZone : profile.timeZone;
  if (displayName && (displayName.length < 2 || displayName.length > 32)) {
    throw new HttpError(400, "INVALID_NAME", "Display name must be 2 to 32 characters.");
  }
  if (bio.length > 180) {
    throw new HttpError(400, "INVALID_BIO", "Keep your bio under 180 characters.");
  }
  const prompts = (patch.prompts ?? profile.prompts ?? [])
    .map((item) => ({ prompt: item.prompt.trim(), answer: item.answer.trim() }))
    .filter((item) => item.prompt && item.answer)
    .slice(0, 3);
  const next: ProfileRecord = {
    ...profile,
    displayName: displayName || profile.displayName,
    bio,
    gender,
    timeZone,
    prompts,
    transgenderIdentity: patch.transgenderIdentity
      ? normalizeTransIdentity(patch.transgenderIdentity)
      : profile.transgenderIdentity,
    transFilterConsent: patch.transFilterConsent ?? profile.transFilterConsent,
    notifyEnabled: patch.notifyEnabled ?? profile.notifyEnabled,
    privatePreviews: patch.privatePreviews ?? profile.privatePreviews,
    lastActiveAt: now.toISOString(),
    profileComplete: (displayName || profile.displayName).length >= 2 && profile.photos.length > 0,
  };
  await store.upsertProfile(next);
  return getMe(user, now);
}

export async function updatePreferences(
  user: UserRecord,
  now: Date,
  patch: {
    preferredGenders?: Gender[];
    minAge?: number;
    maxAge?: number;
    maxDistanceMi?: number;
    includeTransProfiles?: boolean;
  },
): Promise<MeResponse> {
  const profile = await requireProfile(user.id);
  const preferredGenders = patch.preferredGenders
    ? normalizeGenders(patch.preferredGenders)
    : profile.preferredGenders;
  if (!preferredGenders.length) {
    throw new HttpError(400, "INVALID_PREFS", "Choose at least one gender you want to meet.");
  }
  const minAge = Math.max(18, Math.min(99, Number(patch.minAge ?? profile.minAge)));
  const maxAge = Math.max(minAge, Math.min(99, Number(patch.maxAge ?? profile.maxAge)));
  const maxDistanceMi = Math.max(1, Math.min(50, Number(patch.maxDistanceMi ?? profile.maxDistanceMi)));
  await getStore().upsertProfile({
    ...profile,
    preferredGenders,
    minAge,
    maxAge,
    maxDistanceMi,
    includeTransProfiles: patch.includeTransProfiles ?? profile.includeTransProfiles,
    preferencesComplete: true,
    lastActiveAt: now.toISOString(),
  });
  return getMe(user, now);
}

export async function updateLocation(
  user: UserRecord,
  now: Date,
  input: { lat: number; lng: number; timeZone?: string },
): Promise<{ ok: true }> {
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) {
    throw new HttpError(400, "INVALID_LOCATION", "Location could not be read.");
  }
  if (Math.abs(input.lat) > 90 || Math.abs(input.lng) > 180) {
    throw new HttpError(400, "INVALID_LOCATION", "Location could not be read.");
  }
  const profile = await requireProfile(user.id);
  await getStore().upsertProfile({
    ...profile,
    lat: input.lat,
    lng: input.lng,
    locationUpdatedAt: now.toISOString(),
    timeZone: input.timeZone && isValidTimeZone(input.timeZone) ? input.timeZone : profile.timeZone,
    lastActiveAt: now.toISOString(),
  });
  return { ok: true };
}

export async function addPhoto(
  user: UserRecord,
  now: Date,
  file: { bytes: Buffer; mimeType: string },
): Promise<MeResponse> {
  if (!["image/jpeg", "image/png", "image/webp", "image/svg+xml"].includes(file.mimeType)) {
    throw new HttpError(400, "INVALID_PHOTO", "Use a JPEG, PNG, or WebP photo.");
  }
  if (file.bytes.length > PHOTO_MAX_BYTES) {
    throw new HttpError(400, "PHOTO_TOO_LARGE", "Photos must be under 4 MB.");
  }
  const store = getStore();
  const profile = await requireProfile(user.id);
  if (profile.photos.length >= MAX_PHOTOS) {
    throw new HttpError(400, "PHOTO_LIMIT", "You can add up to 5 photos.");
  }
  const id = newId();
  await store.savePhoto(
    {
      id,
      userId: user.id,
      mimeType: file.mimeType,
      storagePath: `${user.id}/${id}`,
      createdAt: now.toISOString(),
    },
    file.bytes,
  );
  const photos = [...profile.photos, id];
  await store.upsertProfile({
    ...profile,
    photos,
    profileComplete: profile.displayName.trim().length >= 2 && photos.length > 0,
    lastActiveAt: now.toISOString(),
  });
  return getMe(user, now);
}

export async function removePhoto(user: UserRecord, now: Date, photoId: string): Promise<MeResponse> {
  const store = getStore();
  const profile = await requireProfile(user.id);
  if (!profile.photos.includes(photoId)) {
    throw new HttpError(404, "PHOTO_NOT_FOUND", "Photo not found.");
  }
  await store.deletePhoto(photoId);
  const photos = profile.photos.filter((id) => id !== photoId);
  await store.upsertProfile({
    ...profile,
    photos,
    profileComplete: profile.displayName.trim().length >= 2 && photos.length > 0,
  });
  return getMe(user, now);
}

export async function joinDanceFloor(user: UserRecord, now: Date): Promise<MeResponse> {
  const { profile, sessionId } = await requireOpenNight(user.id, now);
  if (profile.verificationStatus !== "approved") {
    throw new HttpError(403, "UNVERIFIED", "Finish verification before joining the dance floor.");
  }
  if (!profile.profileComplete) {
    throw new HttpError(400, "PROFILE_INCOMPLETE", "Add a name and at least one face photo first.");
  }
  if (!profile.preferencesComplete) {
    throw new HttpError(400, "PREFS_REQUIRED", "Set your standards before joining the dance floor.");
  }
  if (profile.lat == null || profile.lng == null) {
    throw new HttpError(400, "LOCATION_REQUIRED", "Share a coarse location to join the dance floor.");
  }
  await getStore().setNightStatus({
    userId: user.id,
    sessionId,
    isUp: true,
    wentUpAt: now.toISOString(),
  });
  await touchActive(profile, now);
  return getMe(user, now);
}

export async function leaveDanceFloor(user: UserRecord, now: Date): Promise<MeResponse> {
  const store = getStore();
  const profile = await requireProfile(user.id);
  const night = getNightSession(now, profile.timeZone);
  if (night.sessionId) {
    await store.setNightStatus({
      userId: user.id,
      sessionId: night.sessionId,
      isUp: false,
      wentUpAt: null,
    });
  }
  const conversations = await store.listConversationsForUser(user.id);
  const peers = new Set<string>();
  for (const conversation of conversations) {
    if (night.sessionId && conversation.sessionId !== night.sessionId) continue;
    peers.add(conversation.userA === user.id ? conversation.userB : conversation.userA);
    await store.deleteConversation(conversation.id);
  }
  publishMany([user.id, ...peers], "leave", { userId: user.id });
  return getMe(user, now);
}

export async function setUp(user: UserRecord, now: Date, isUp: boolean): Promise<MeResponse> {
  return isUp ? joinDanceFloor(user, now) : leaveDanceFloor(user, now);
}

export async function heartbeat(user: UserRecord, now: Date): Promise<{ ok: true; activityLabel: string }> {
  const profile = await requireProfile(user.id);
  const next = await touchActive(profile, now);
  return { ok: true, activityLabel: activityLabel(next.lastActiveAt, now).label };
}

export async function discover(
  user: UserRecord,
  now: Date,
  filters?: { maxDistanceMi?: number; minAge?: number; maxAge?: number },
): Promise<{ people: PublicProfile[]; emptyReason: string | null; canUndo: boolean }> {
  const { profile, sessionId } = await requireOpenNight(user.id, now);
  const store = getStore();
  const status = await store.getNightStatus(user.id, sessionId);
  if (!status?.isUp) {
    throw new HttpError(403, "NOT_UP", "Join the dance floor to see who is nearby.");
  }
  if (profile.verificationStatus !== "approved") {
    throw new HttpError(403, "UNVERIFIED", "Finish verification before joining the dance floor.");
  }
  if (profile.lat == null || profile.lng == null) {
    return { people: [], emptyReason: "location_denied", canUndo: false };
  }
  await touchActive(profile, now);
  const myAge = ageOnDate(user.dateOfBirth, now, profile.timeZone);
  const maxDistance = Math.min(
    profile.maxDistanceMi,
    filters?.maxDistanceMi ?? profile.maxDistanceMi,
  );
  const minAge = Math.max(profile.minAge, filters?.minAge ?? profile.minAge);
  const maxAge = Math.min(profile.maxAge, filters?.maxAge ?? profile.maxAge);
  const upIds = await store.listUpUserIds(sessionId);
  const blocked = new Set(await store.listBlockedIds(user.id));
  const passed = new Set(await store.listPassedIds(user.id, sessionId));
  const people: Array<PublicProfile & { miles: number }> = [];

  for (const otherId of upIds) {
    if (otherId === user.id || blocked.has(otherId) || passed.has(otherId)) continue;
    const otherUser = await store.getUserById(otherId);
    const other = await store.getProfile(otherId);
    if (!otherUser || !other || !other.profileComplete) continue;
    if (other.verificationStatus !== "approved") continue;
    if (other.lat == null || other.lng == null) continue;
    const otherNight = getNightSession(now, other.timeZone);
    if (otherNight.phase !== "open") continue;
    const otherStatus = await store.getNightStatus(otherId, otherNight.sessionId ?? "");
    if (!otherStatus?.isUp) continue;
    const otherAge = ageOnDate(otherUser.dateOfBirth, now, other.timeZone);
    if (!mutuallyCompatible(profile, other, myAge, otherAge)) continue;
    if (otherAge < minAge || otherAge > maxAge) continue;
    const miles = haversineMiles(profile.lat, profile.lng, other.lat, other.lng);
    if (miles > maxDistance) continue;
    const activity = activityLabel(other.lastActiveAt, now);
    people.push({
      ...toPublicProfile(other, otherAge, {
        distanceLabel: formatDistanceLabel(miles),
        activityLabel: activity.label,
        onlineNow: activity.onlineNow,
      }),
      miles,
    });
  }

  people.sort((a, b) => a.miles - b.miles);
  const cards = people.map(({ miles: _miles, ...card }) => card);
  if (cards.length === 0) {
    const anyUp = upIds.filter((id) => id !== user.id).length > 0;
    const lastPass = await store.getLastPass(user.id, sessionId);
    return { people: [], emptyReason: anyUp ? "filters" : "nobody", canUndo: Boolean(lastPass) };
  }
  const lastPass = await store.getLastPass(user.id, sessionId);
  return { people: cards, emptyReason: null, canUndo: Boolean(lastPass) };
}

async function assertCanInteract(user: UserRecord, otherId: string, now: Date) {
  const { profile, sessionId } = await requireOpenNight(user.id, now);
  const store = getStore();
  if (await store.isBlockedEitherWay(user.id, otherId)) {
    throw new HttpError(403, "BLOCKED", "This person is unavailable.");
  }
  const otherUser = await store.getUserById(otherId);
  const other = await store.getProfile(otherId);
  if (!otherUser || !other) throw new HttpError(404, "NOT_FOUND", "Profile not found.");
  const myStatus = await store.getNightStatus(user.id, sessionId);
  const otherNight = getNightSession(now, other.timeZone);
  const otherStatus =
    otherNight.sessionId != null
      ? await store.getNightStatus(otherId, otherNight.sessionId)
      : null;
  if (profile.verificationStatus !== "approved" || other.verificationStatus !== "approved") {
    throw new HttpError(403, "UNVERIFIED", "Finish verification before joining the dance floor.");
  }
  if (!myStatus?.isUp || !otherStatus?.isUp) {
    throw new HttpError(403, "NOT_UP", "Both people need to be on the dance floor tonight.");
  }
  const myAge = ageOnDate(user.dateOfBirth, now, profile.timeZone);
  const otherAge = ageOnDate(otherUser.dateOfBirth, now, other.timeZone);
  if (!mutuallyCompatible(profile, other, myAge, otherAge)) {
    throw new HttpError(403, "INCOMPATIBLE", "This profile is not available to you.");
  }
  return { profile, other, otherUser, otherAge, sessionId };
}

export async function getPublicProfile(
  user: UserRecord,
  otherId: string,
  now: Date,
): Promise<PublicProfile> {
  const { other, otherAge, profile } = await assertCanInteract(user, otherId, now);
  let distanceLabel: string | undefined;
  if (profile.lat != null && profile.lng != null && other.lat != null && other.lng != null) {
    distanceLabel = formatDistanceLabel(haversineMiles(profile.lat, profile.lng, other.lat, other.lng));
  }
  const activity = activityLabel(other.lastActiveAt, now);
  return toPublicProfile(other, otherAge, {
    distanceLabel,
    activityLabel: activity.label,
    onlineNow: activity.onlineNow,
  });
}

function conversationPeer(conversation: { userA: string; userB: string }, userId: string): string {
  return conversation.userA === userId ? conversation.userB : conversation.userA;
}

async function loadLiveConversation(conversationId: string, userId: string, now: Date) {
  await cleanupExpired(now);
  const conversation = await getStore().getConversation(conversationId);
  if (!conversation) throw new HttpError(404, "NOT_FOUND", "Conversation not found.");
  if (conversation.userA !== userId && conversation.userB !== userId) {
    throw new HttpError(404, "NOT_FOUND", "Conversation not found.");
  }
  if (new Date(conversation.expiresAt).getTime() <= now.getTime()) {
    await getStore().deleteConversation(conversation.id);
    throw new HttpError(404, "EXPIRED", "This conversation ended at 7 a.m.");
  }
  return conversation;
}

export async function startConversation(
  user: UserRecord,
  now: Date,
  recipientId: string,
  body: string,
): Promise<ConversationView> {
  const text = body.trim();
  if (!text) throw new HttpError(400, "EMPTY_MESSAGE", "Write a short intro.");
  if (text.length > INTRO_MAX_CHARS) {
    throw new HttpError(400, "INTRO_TOO_LONG", "Keep the first message under 280 characters.");
  }
  const { sessionId, profile } = await assertCanInteract(user, recipientId, now);
  const store = getStore();
  const existing = await store.findConversation(sessionId, user.id, recipientId);
  if (existing) {
    return getConversation(user, existing.id, now);
  }
  const used = await store.getNewConversationCount(user.id, sessionId);
  if (used >= newConversationsPerNight()) {
    throw new HttpError(429, "RATE_LIMIT", "You have reached tonight's new conversation limit.");
  }
  const [userA, userB] = pairKey(user.id, recipientId);
  const bounds = sessionBounds(sessionId, profile.timeZone);
  const conversationId = newId();
  const createdAt = now.toISOString();
  await store.createConversation({
    id: conversationId,
    sessionId,
    userA,
    userB,
    initiatorId: user.id,
    status: "request",
    timeZone: profile.timeZone,
    createdAt,
    expiresAt: bounds.closesAt.toISOString(),
    lastMessageAt: createdAt,
  });
  await store.addMessage({
    id: newId(),
    conversationId,
    senderId: user.id,
    body: text,
    createdAt,
    deliveredAt: null,
    readAt: null,
  });
  await store.incrementNewConversationCount(user.id, sessionId);
  publishMany([user.id, recipientId], "inbox", { conversationId });
  return getConversation(user, conversationId, now);
}

export async function listInbox(
  user: UserRecord,
  now: Date,
): Promise<{ requests: InboxItem[]; conversations: InboxItem[] }> {
  const { sessionId } = await requireOpenNight(user.id, now);
  const store = getStore();
  const blocked = new Set(await store.listBlockedIds(user.id));
  const rows = await store.listConversationsForUser(user.id);
  const requests: InboxItem[] = [];
  const conversations: InboxItem[] = [];
  for (const row of rows) {
    if (row.sessionId !== sessionId) continue;
    if (new Date(row.expiresAt).getTime() <= now.getTime()) continue;
    const otherId = conversationPeer(row, user.id);
    if (blocked.has(otherId)) continue;
    const otherUser = await store.getUserById(otherId);
    const other = await store.getProfile(otherId);
    if (!otherUser || !other) continue;
    const messages = await store.listMessages(row.id);
    const last = messages[messages.length - 1];
    const unreadCount = messages.filter(
      (message) => message.senderId !== user.id && !message.readAt,
    ).length;
    const item: InboxItem = {
      id: row.id,
      otherUser: toPublicProfile(other, ageOnDate(otherUser.dateOfBirth, now, other.timeZone), {
        activityLabel: activityLabel(other.lastActiveAt, now).label,
        onlineNow: activityLabel(other.lastActiveAt, now).onlineNow,
      }),
      status: row.status,
      lastMessage: last?.body ?? "",
      lastMessageAt: last?.createdAt ?? row.lastMessageAt,
      unreadCount,
      expiresAt: row.expiresAt,
      initiatorId: row.initiatorId,
    };
    if (row.status === "request" && row.initiatorId !== user.id) requests.push(item);
    else conversations.push(item);
  }
  return { requests, conversations };
}

export async function getConversation(
  user: UserRecord,
  conversationId: string,
  now: Date,
): Promise<ConversationView> {
  await requireOpenNight(user.id, now);
  const conversation = await loadLiveConversation(conversationId, user.id, now);
  const store = getStore();
  const otherId = conversationPeer(conversation, user.id);
  if (await store.isBlockedEitherWay(user.id, otherId)) {
    throw new HttpError(403, "BLOCKED", "This person is unavailable.");
  }
  const otherUser = await store.getUserById(otherId);
  const other = await store.getProfile(otherId);
  if (!otherUser || !other) throw new HttpError(404, "NOT_FOUND", "Conversation not found.");
  const myNight = getNightSession(now, (await requireProfile(user.id)).timeZone);
  const otherNight = getNightSession(now, other.timeZone);
  const myStatus =
    myNight.sessionId != null ? await store.getNightStatus(user.id, myNight.sessionId) : null;
  const otherStatus =
    otherNight.sessionId != null ? await store.getNightStatus(otherId, otherNight.sessionId) : null;
  if (!myStatus?.isUp || !otherStatus?.isUp) {
    await store.deleteConversation(conversation.id);
    throw new HttpError(404, "EXPIRED", "This conversation is no longer available.");
  }
  const messages = await store.listMessages(conversation.id);
  for (const message of messages) {
    if (message.senderId !== user.id && !message.deliveredAt) {
      message.deliveredAt = now.toISOString();
      await store.updateMessage(message);
    }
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
  return {
    id: conversation.id,
    status: conversation.status,
    otherUser: toPublicProfile(other, ageOnDate(otherUser.dateOfBirth, now, other.timeZone), {
      activityLabel: activityLabel(other.lastActiveAt, now).label,
      onlineNow: activityLabel(other.lastActiveAt, now).onlineNow,
    }),
    initiatorId: conversation.initiatorId,
    expiresAt: conversation.expiresAt,
    serverNow: now.toISOString(),
    canSend,
    restriction,
    messages: messages.map((message) => ({
      id: message.id,
      senderId: message.senderId,
      body: message.body,
      createdAt: message.createdAt,
      delivery: message.readAt ? "read" : message.deliveredAt ? "delivered" : "sent",
      mine: message.senderId === user.id,
    })),
  };
}

export async function sendMessage(
  user: UserRecord,
  conversationId: string,
  now: Date,
  body: string,
): Promise<ConversationView> {
  await requireOpenNight(user.id, now);
  const conversation = await loadLiveConversation(conversationId, user.id, now);
  const store = getStore();
  const otherId = conversationPeer(conversation, user.id);
  if (await store.isBlockedEitherWay(user.id, otherId)) {
    throw new HttpError(403, "BLOCKED", "This person is unavailable.");
  }
  const text = body.trim();
  if (!text) throw new HttpError(400, "EMPTY_MESSAGE", "Write a message.");
  const messages = await store.listMessages(conversation.id);
  if (conversation.status === "request") {
    if (conversation.initiatorId === user.id) {
      throw new HttpError(
        403,
        "INTRO_LIMIT",
        "You can send only one intro until they reply.",
      );
    }
    conversation.status = "active";
  }
  if (text.length > MESSAGE_MAX_CHARS) {
    throw new HttpError(400, "MESSAGE_TOO_LONG", "Keep messages under 1000 characters.");
  }
  const createdAt = now.toISOString();
  await store.addMessage({
    id: newId(),
    conversationId: conversation.id,
    senderId: user.id,
    body: text,
    createdAt,
    deliveredAt: null,
    readAt: null,
  });
  conversation.lastMessageAt = createdAt;
  await store.updateConversation(conversation);
  publishMany([user.id, otherId], "message", { conversationId: conversation.id });
  return getConversation(user, conversation.id, now);
}

export async function markRead(user: UserRecord, conversationId: string, now: Date): Promise<void> {
  await requireOpenNight(user.id, now);
  const conversation = await loadLiveConversation(conversationId, user.id, now);
  const store = getStore();
  const messages = await store.listMessages(conversation.id);
  for (const message of messages) {
    if (message.senderId !== user.id && !message.readAt) {
      message.deliveredAt = message.deliveredAt ?? now.toISOString();
      message.readAt = now.toISOString();
      await store.updateMessage(message);
    }
  }
  const otherId = conversationPeer(conversation, user.id);
  publishMany([otherId], "read", { conversationId });
}

export async function blockUser(user: UserRecord, otherId: string, now: Date): Promise<void> {
  if (user.id === otherId) throw new HttpError(400, "INVALID_BLOCK", "You cannot block yourself.");
  const store = getStore();
  await store.addBlock({
    blockerId: user.id,
    blockedId: otherId,
    createdAt: now.toISOString(),
  });
  const conversations = await store.listConversationsForUser(user.id);
  for (const conversation of conversations) {
    const peer = conversationPeer(conversation, user.id);
    if (peer === otherId) await store.deleteConversation(conversation.id);
  }
  publishMany([user.id, otherId], "block", { userId: otherId });
}

export async function reportUser(
  user: UserRecord,
  now: Date,
  input: { reportedId: string; reason: string; details?: string; conversationId?: string },
): Promise<{ id: string; retainUntil: string }> {
  const store = getStore();
  const reported = await store.getProfile(input.reportedId);
  if (!reported) throw new HttpError(404, "NOT_FOUND", "Profile not found.");
  let messages: unknown[] = [];
  if (input.conversationId) {
    const conversation = await store.getConversation(input.conversationId);
    if (
      conversation &&
      (conversation.userA === user.id || conversation.userB === user.id)
    ) {
      messages = await store.listMessages(conversation.id);
    }
  }
  const retainUntil = new Date(
    now.getTime() + reportRetentionDays() * 24 * 60 * 60 * 1000,
  ).toISOString();
  const id = newId();
  await store.addReport({
    id,
    reporterId: user.id,
    reportedId: input.reportedId,
    reason: input.reason.trim() || "unspecified",
    details: (input.details ?? "").trim(),
    evidenceJson: JSON.stringify({
      reportedProfile: {
        displayName: reported.displayName,
        bio: reported.bio,
        gender: reported.gender,
        photos: reported.photos,
      },
      messages,
      capturedAt: now.toISOString(),
    }),
    createdAt: now.toISOString(),
    retainUntil,
  });
  return { id, retainUntil };
}

export async function deleteAccount(user: UserRecord, now: Date): Promise<void> {
  const store = getStore();
  const profile = await store.getProfile(user.id);
  if (profile) {
    for (const photoId of profile.photos) {
      await store.deletePhoto(photoId);
    }
  }
  const conversations = await store.listConversationsForUser(user.id);
  for (const conversation of conversations) {
    await store.deleteConversation(conversation.id);
  }
  await store.deleteSessionsForUser(user.id);
  await store.markUserDeleted(user.id, now.toISOString());
}

export async function getPhotoForViewer(photoId: string, viewerId: string | null) {
  const photo = await getStore().getPhoto(photoId);
  if (!photo) return null;
  if (viewerId && (await getStore().isBlockedEitherWay(viewerId, photo.userId))) {
    return null;
  }
  return photo;
}

export async function nightStatusFor(user: UserRecord, now: Date) {
  await cleanupExpired(now);
  const profile = await requireProfile(user.id);
  return getNightSession(now, profile.timeZone);
}

export async function passPerson(user: UserRecord, otherId: string, now: Date): Promise<{ ok: true; canUndo: true }> {
  const { sessionId } = await requireOpenNight(user.id, now);
  if (user.id === otherId) throw new HttpError(400, "INVALID_PASS", "You cannot pass yourself.");
  const store = getStore();
  const status = await store.getNightStatus(user.id, sessionId);
  if (!status?.isUp) {
    throw new HttpError(403, "NOT_UP", "Join the dance floor to browse nearby.");
  }
  await store.addPass({
    passerId: user.id,
    passedId: otherId,
    sessionId,
    createdAt: now.toISOString(),
  });
  publishMany([user.id], "pass", { userId: otherId });
  return { ok: true, canUndo: true };
}

export async function undoLastPass(user: UserRecord, now: Date): Promise<{ ok: true; restoredId: string | null }> {
  const { sessionId } = await requireOpenNight(user.id, now);
  const store = getStore();
  const last = await store.getLastPass(user.id, sessionId);
  if (!last) return { ok: true, restoredId: null };
  await store.removePass(user.id, last.passedId, sessionId);
  publishMany([user.id], "pass", { userId: last.passedId, undo: true });
  return { ok: true, restoredId: last.passedId };
}

export async function dismissRequest(
  user: UserRecord,
  conversationId: string,
  now: Date,
): Promise<{ ok: true }> {
  await requireOpenNight(user.id, now);
  const conversation = await loadLiveConversation(conversationId, user.id, now);
  if (conversation.status !== "request" || conversation.initiatorId === user.id) {
    throw new HttpError(403, "CANNOT_DISMISS", "Only the recipient can dismiss a request.");
  }
  const otherId = conversationPeer(conversation, user.id);
  await getStore().deleteConversation(conversation.id);
  publishMany([user.id, otherId], "inbox", { conversationId });
  return { ok: true };
}

export async function startVerification(user: UserRecord, now: Date) {
  const profile = await requireProfile(user.id);
  if (profile.photos.length < 1) {
    throw new HttpError(400, "PHOTO_REQUIRED", "Add a clear face photo before verification.");
  }
  const result = await getVerificationProvider().start(user.id);
  await getStore().upsertProfile({
    ...profile,
    verificationStatus: result.status === "failed" ? "failed" : "pending",
    verificationUpdatedAt: now.toISOString(),
    lastActiveAt: now.toISOString(),
  });
  return {
    ...result,
    verificationStatus: result.status === "failed" ? "failed" : "pending",
    canSimulate: canSimulateVerification(),
  };
}

export async function simulateVerification(
  user: UserRecord,
  now: Date,
  outcome: "approved" | "failed" | "retry" | "pending",
) {
  if (!canSimulateVerification()) {
    throw new HttpError(403, "SIMULATION_DISABLED", "Verification simulation is development-only.");
  }
  const profile = await requireProfile(user.id);
  const status = outcome === "retry" ? "retry" : outcome;
  await getStore().upsertProfile({
    ...profile,
    verificationStatus: status,
    verificationUpdatedAt: now.toISOString(),
    lastActiveAt: now.toISOString(),
  });
  return getMe(user, now);
}

export async function verificationState(user: UserRecord) {
  const profile = await requireProfile(user.id);
  return {
    verificationStatus: profile.verificationStatus,
    verified: profile.verificationStatus === "approved",
    canSimulate: canSimulateVerification(),
    provider: getVerificationProvider().name,
    message:
      profile.verificationStatus === "approved"
        ? "Selfie verification succeeded. This check does not guarantee there are no fake profiles."
        : "Live selfie and profile-photo comparison. This does not guarantee there are no fake profiles.",
  };
}

export async function agePresenceForDev(user: UserRecord, minutesAgo: number, now: Date) {
  if (!canSimulateVerification() && process.env.NODE_ENV === "production") {
    throw new HttpError(403, "DEV_DISABLED", "Development controls are disabled in production.");
  }
  if (process.env.NODE_ENV === "production") {
    throw new HttpError(403, "DEV_DISABLED", "Development controls are disabled in production.");
  }
  const profile = await requireProfile(user.id);
  const aged = new Date(now.getTime() - Math.max(0, minutesAgo) * 60 * 1000);
  await getStore().upsertProfile({
    ...profile,
    lastActiveAt: aged.toISOString(),
  });
  return { ok: true, lastActiveAt: aged.toISOString() };
}
