import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isAdult } from "../src/lib/age";
import { assertDevClockAllowed, isDevClockAllowed, resolveNow } from "../src/lib/clock";
import { activityLabel, formatDistanceLabel } from "../src/lib/distance";
import { getNightSession, nightSessionIdFor, sessionBounds } from "../src/lib/night";
import { mutuallyCompatible } from "../src/lib/prefs";
import { assertNoPrivateFields, collectKeys } from "../src/lib/privacy";
import {
  blockUser,
  cleanupExpired,
  discover,
  getConversation,
  getMe,
  getPublicProfile,
  joinDanceFloor,
  leaveDanceFloor,
  listInbox,
  passPerson,
  reportUser,
  sendMessage,
  signup,
  simulateVerification,
  startConversation,
  startVerification,
  undoLastPass,
  updateLocation,
  updatePreferences,
  updateProfile,
  addPhoto,
} from "../src/lib/services";
import { setStoreForTests } from "../src/lib/store";
import { SqliteStore } from "../src/lib/store/sqlite";
import { getStore } from "../src/lib/store";
import { canSimulateVerification } from "../src/lib/verification";
import type { ProfileRecord, UserRecord } from "../src/lib/types";

const TZ = "America/New_York";

function nightNow() {
  return new Date("2026-12-21T04:30:00.000Z");
}

function dayNow() {
  return new Date("2026-12-20T16:00:00.000Z");
}

async function makeUser(
  email: string,
  extras?: {
    gender?: "woman" | "man" | "nonbinary" | "other";
    lat?: number;
    lng?: number;
    dob?: string;
    timeZone?: string;
    preferredGenders?: Array<"woman" | "man" | "nonbinary" | "other">;
    verified?: boolean;
    prefs?: boolean;
    trans?: ProfileRecord["transgenderIdentity"];
    consent?: boolean;
    includeTrans?: boolean;
  },
) {
  const now = nightNow();
  const timeZone = extras?.timeZone ?? TZ;
  const { userId } = await signup({
    email,
    password: "password12",
    dateOfBirth: extras?.dob ?? "1996-04-12",
    ageConfirmed: true,
    timeZone,
    now,
  });
  const user = (await getStore().getUserById(userId))!;
  await updateProfile(user, now, {
    displayName: email.split("@")[0].padEnd(2, "x"),
    bio: "On the floor tonight",
    gender: extras?.gender ?? "woman",
    transgenderIdentity: extras?.trans ?? "undisclosed",
    transFilterConsent: extras?.consent ?? false,
  });
  await addPhoto(user, now, {
    bytes: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
    mimeType: "image/svg+xml",
  });
  await updateLocation(user, now, {
    lat: extras?.lat ?? 40.73,
    lng: extras?.lng ?? -73.99,
    timeZone,
  });
  if (extras?.prefs !== false) {
    await updatePreferences(user, now, {
      preferredGenders: extras?.preferredGenders ?? ["woman", "man", "nonbinary", "other"],
      minAge: 21,
      maxAge: 40,
      maxDistanceMi: 10,
      includeTransProfiles: extras?.includeTrans ?? true,
    });
  }
  if (extras?.verified !== false) {
    await startVerification(user, now);
    await simulateVerification(user, now, "approved");
  }
  return user;
}

async function readyPair() {
  const a = await makeUser("a@example.com", { gender: "woman" });
  const b = await makeUser("b@example.com", { gender: "man", lat: 40.731, lng: -73.991 });
  const now = nightNow();
  await joinDanceFloor(a, now);
  await joinDanceFloor(b, now);
  return { a, b, now };
}

describe("RUUP acceptance", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ruup-"));
    process.env.RUUP_DATA_DIR = dir;
    setStoreForTests(new SqliteStore(path.join(dir, "test.sqlite")));
  });

  afterEach(() => {
    setStoreForTests(undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("keeps discovery and messaging closed outside 10 p.m.–7 a.m. local time", async () => {
    const user = await makeUser("nightgate@example.com");
    await expect(joinDanceFloor(user, dayNow())).rejects.toMatchObject({ code: "NIGHT_CLOSED" });
    await expect(discover(user, dayNow())).rejects.toMatchObject({ code: "NIGHT_CLOSED" });
    await expect(startConversation(user, dayNow(), "someone", "hello")).rejects.toMatchObject({
      code: "NIGHT_CLOSED",
    });
    const me = await getMe(user, dayNow());
    expect(me.night.phase).toBe("closed");
    expect(me.displayName).toBeTruthy();
  });

  it("handles overnight sessions, midnight crossing, and DST transitions", () => {
    const beforeMidnight = new Date("2026-12-21T04:30:00.000Z");
    const afterMidnight = new Date("2026-12-21T06:15:00.000Z");
    expect(nightSessionIdFor(beforeMidnight, TZ)).toBe("2026-12-20");
    expect(nightSessionIdFor(afterMidnight, TZ)).toBe("2026-12-20");
    expect(getNightSession(afterMidnight, TZ).phase).toBe("open");
    expect(getNightSession(new Date("2026-12-21T12:00:00.000Z"), TZ).phase).toBe("closed");

    const beforeSpring = new Date("2026-03-08T06:30:00.000Z");
    const afterSpring = new Date("2026-03-08T07:30:00.000Z");
    expect(nightSessionIdFor(beforeSpring, TZ)).toBe("2026-03-07");
    expect(nightSessionIdFor(afterSpring, TZ)).toBe("2026-03-07");

    const fallFirst = new Date("2026-11-01T05:30:00.000Z");
    const fallSecond = new Date("2026-11-01T06:30:00.000Z");
    expect(nightSessionIdFor(fallFirst, TZ)).toBe("2026-10-31");
    expect(nightSessionIdFor(fallSecond, TZ)).toBe("2026-10-31");
    expect(sessionBounds("2026-03-07", TZ).closesAt.toISOString()).toBe("2026-03-08T11:00:00.000Z");
  });

  it("1. unverified users cannot enter the dance floor", async () => {
    const user = await makeUser("unverified@example.com", { verified: false });
    await expect(joinDanceFloor(user, nightNow())).rejects.toMatchObject({ code: "UNVERIFIED" });
    await startVerification(user, nightNow());
    await simulateVerification(user, nightNow(), "pending");
    await expect(joinDanceFloor(user, nightNow())).rejects.toMatchObject({ code: "UNVERIFIED" });
    const me = await getMe(user, nightNow());
    expect(me.verified).toBe(false);
    expect(me.onDanceFloor).toBe(false);
  });

  it("2. users stay invisible until they explicitly join the dance floor", async () => {
    const viewer = await makeUser("viewer@example.com", { gender: "woman" });
    const hidden = await makeUser("hidden@example.com", { gender: "man", lat: 40.731, lng: -73.991 });
    const live = await makeUser("live@example.com", { gender: "man", lat: 40.732, lng: -73.992 });
    const now = nightNow();
    await joinDanceFloor(viewer, now);
    await joinDanceFloor(live, now);
    const beforeJoin = await getMe(hidden, now);
    expect(beforeJoin.onDanceFloor).toBe(false);
    const result = await discover(viewer, now);
    expect(result.people.map((person) => person.displayName)).toEqual(["live"]);
    expect(result.people.find((person) => person.id === hidden.id)).toBeUndefined();
  });

  it("3. mutual discovery preferences respect age, distance, gender, and private trans rules", async () => {
    const viewer = await makeUser("prefs@example.com", {
      gender: "woman",
      includeTrans: false,
      trans: "no",
      consent: true,
    });
    const far = await makeUser("far@example.com", { gender: "man", lat: 41.2, lng: -73.99, trans: "no", consent: true });
    const young = await makeUser("young@example.com", {
      gender: "man",
      dob: "2006-01-01",
      lat: 40.731,
      lng: -73.991,
      trans: "no",
      consent: true,
    });
    const undisclosed = await makeUser("undisclosed@example.com", {
      gender: "man",
      lat: 40.731,
      lng: -73.991,
      trans: "undisclosed",
      consent: false,
    });
    const match = await makeUser("match@example.com", {
      gender: "man",
      lat: 40.731,
      lng: -73.991,
      trans: "no",
      consent: true,
      preferredGenders: ["man"],
    });
    const now = nightNow();
    await joinDanceFloor(viewer, now);
    await joinDanceFloor(far, now);
    await joinDanceFloor(young, now);
    await joinDanceFloor(undisclosed, now);
    await joinDanceFloor(match, now);
    expect((await discover(viewer, now)).people).toHaveLength(0);

    await updatePreferences(match, now, { preferredGenders: ["woman", "man"] });
    const open = await discover(viewer, now);
    expect(open.people.map((person) => person.displayName)).toEqual(["match"]);
    expect(open.people.find((person) => person.id === undisclosed.id)).toBeUndefined();
    expect(formatDistanceLabel(0.2)).toBe("< 0.5 mi");

    const viewerProfile = (await getStore().getProfile(viewer.id))!;
    const undisclosedProfile = (await getStore().getProfile(undisclosed.id))!;
    expect(mutuallyCompatible(viewerProfile, undisclosedProfile, 30, 30)).toBe(false);
  });

  it("4. activity indicators do not become stale", async () => {
    const { a, b, now } = await readyPair();
    const fresh = await discover(a, now);
    expect(fresh.people[0]?.activityLabel).toBe("Online now");
    expect(fresh.people[0]?.onlineNow).toBe(true);

    const profile = (await getStore().getProfile(b.id))!;
    await getStore().upsertProfile({
      ...profile,
      lastActiveAt: new Date(now.getTime() - 8 * 60 * 1000).toISOString(),
    });
    const later = new Date(now.getTime() + 1000);
    const aged = activityLabel((await getStore().getProfile(b.id))!.lastActiveAt, later);
    expect(aged.onlineNow).toBe(false);
    expect(aged.label).toBe("Active 8 minutes ago");
    const nearby = await discover(a, later);
    expect(nearby.people[0]?.onlineNow).toBe(false);
    expect(nearby.people[0]?.activityLabel).toMatch(/^Active /);
  });

  it("5. passing and blocking behave differently", async () => {
    const viewer = await makeUser("passa@example.com", { gender: "woman" });
    const passed = await makeUser("passb@example.com", { gender: "man", lat: 40.731, lng: -73.991 });
    const blocked = await makeUser("blockc@example.com", { gender: "man", lat: 40.732, lng: -73.992 });
    const now = nightNow();
    await joinDanceFloor(viewer, now);
    await joinDanceFloor(passed, now);
    await joinDanceFloor(blocked, now);

    await passPerson(viewer, passed.id, now);
    const afterPass = await discover(viewer, now);
    expect(afterPass.people.map((person) => person.id)).toEqual([blocked.id]);
    expect((await discover(passed, now)).people.map((person) => person.id)).toContain(viewer.id);
    expect(afterPass.canUndo).toBe(true);

    await undoLastPass(viewer, now);
    expect((await discover(viewer, now)).people.map((person) => person.id).sort()).toEqual(
      [blocked.id, passed.id].sort(),
    );

    await blockUser(viewer, blocked.id, now);
    expect((await discover(viewer, now)).people.map((person) => person.id)).toEqual([passed.id]);
    expect((await discover(blocked, now)).people.map((person) => person.id)).not.toContain(viewer.id);
    await expect(getPublicProfile(viewer, blocked.id, now)).rejects.toMatchObject({ code: "BLOCKED" });
  });

  it("6. replying converts a request into an active chat automatically", async () => {
    const { a, b, now } = await readyPair();
    const conversation = await startConversation(a, now, b.id, "One intro only");
    await expect(sendMessage(a, conversation.id, now, "Second ping")).rejects.toMatchObject({
      code: "INTRO_LIMIT",
    });
    const inbox = await listInbox(b, now);
    expect(inbox.requests).toHaveLength(1);
    expect(inbox.conversations).toHaveLength(0);
    const replied = await sendMessage(b, conversation.id, now, "Yes, nearby");
    expect(replied.status).toBe("active");
    const after = await listInbox(b, now);
    expect(after.requests).toHaveLength(0);
    expect(after.conversations).toHaveLength(1);
    const follow = await sendMessage(a, conversation.id, now, "Meet in 20?");
    expect(follow.messages).toHaveLength(3);
  });

  it("7. leaving the dance floor removes the session and chats from both sides immediately", async () => {
    const { a, b, now } = await readyPair();
    const conversation = await startConversation(a, now, b.id, "Still out?");
    await sendMessage(b, conversation.id, now, "Yes");
    await leaveDanceFloor(a, now);
    expect((await getMe(a, now)).onDanceFloor).toBe(false);
    expect((await listInbox(a, now)).conversations).toHaveLength(0);
    expect((await listInbox(b, now)).conversations).toHaveLength(0);
    await expect(getConversation(b, conversation.id, now)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(discover(b, now)).resolves.toMatchObject({ people: [] });
  });

  it("8. rejoining does not restore deleted chats or bypass anti-spam limits", async () => {
    const { a, b, now } = await readyPair();
    const first = await startConversation(a, now, b.id, "Hello tonight");
    await leaveDanceFloor(a, now);
    await joinDanceFloor(a, now);
    await expect(getConversation(a, first.id, now)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await listInbox(a, now)).conversations).toHaveLength(0);
    const used = await getStore().getNewConversationCount(a.id, "2026-12-20");
    expect(used).toBe(1);
    const second = await startConversation(a, now, b.id, "Trying again");
    expect(second.id).not.toBe(first.id);
    expect(await getStore().getNewConversationCount(a.id, "2026-12-20")).toBe(2);
  });

  it("9. the 7 a.m. morning reset works across time zones and resets nightly passes", async () => {
    const ny = await makeUser("ny@example.com", { gender: "woman", timeZone: "America/New_York" });
    const la = await makeUser("la@example.com", {
      gender: "man",
      timeZone: "America/Los_Angeles",
      lat: 40.731,
      lng: -73.991,
    });
    const now = new Date("2026-12-21T06:30:00.000Z"); // 1:30 a.m. EST / 10:30 p.m. PST
    await joinDanceFloor(ny, now);
    await joinDanceFloor(la, now);
    await passPerson(ny, la.id, now);
    const conversation = await startConversation(la, now, ny.id, "Keep this for the report");
    const report = await reportUser(ny, now, {
      reportedId: la.id,
      reason: "spam",
      conversationId: conversation.id,
    });

    const nyMorning = new Date("2026-12-21T12:05:00.000Z");
    await cleanupExpired(nyMorning);
    expect((await getMe(ny, nyMorning)).onDanceFloor).toBe(false);
    expect((await getMe(ny, nyMorning)).profileComplete).toBe(true);
    await expect(getConversation(ny, conversation.id, nyMorning)).rejects.toMatchObject({
      code: "NIGHT_CLOSED",
    });
    await expect(getConversation(ny, conversation.id, now)).rejects.toMatchObject({ code: "NOT_FOUND" });

    const laStillNight = new Date("2026-12-21T12:05:00.000Z"); // 4:05 a.m. PST
    expect(getNightSession(laStillNight, "America/Los_Angeles").phase).toBe("open");
    expect((await getMe(la, laStillNight)).onDanceFloor).toBe(true);

    const nextNight = new Date("2026-12-22T07:00:00.000Z"); // 2:00 a.m. EST / 11:00 p.m. PST
    await joinDanceFloor(ny, nextNight);
    await joinDanceFloor(la, nextNight);
    const restored = await discover(ny, nextNight);
    expect(restored.people.map((person) => person.id)).toContain(la.id);

    const reports = await getStore().listReports();
    expect(reports).toHaveLength(1);
    expect(reports[0].id).toBe(report.id);
    expect(reports[0].evidenceJson).toContain("Keep this for the report");
  });

  it("10. users cannot access someone else's private conversations or precise location", async () => {
    const a = await makeUser("priva@example.com", { gender: "woman" });
    const b = await makeUser("privb@example.com", { gender: "man", lat: 40.731, lng: -73.991 });
    const c = await makeUser("privc@example.com", { gender: "man", lat: 40.732, lng: -73.992 });
    const now = nightNow();
    await joinDanceFloor(a, now);
    await joinDanceFloor(b, now);
    await joinDanceFloor(c, now);
    const me = await getMe(a, now);
    const nearby = await discover(a, now);
    const profile = await getPublicProfile(a, b.id, now);
    const conversation = await startConversation(a, now, b.id, "Private?");
    await expect(getConversation(c, conversation.id, now)).rejects.toMatchObject({ code: "NOT_FOUND" });
    assertNoPrivateFields(me);
    assertNoPrivateFields(nearby);
    assertNoPrivateFields(profile);
    assertNoPrivateFields(conversation);
    expect(collectKeys(profile).has("transgenderIdentity")).toBe(false);
    expect(collectKeys(nearby).has("includeTransProfiles")).toBe(false);
    expect(JSON.stringify({ me, nearby, profile, conversation })).not.toContain("1996-04-12");
    expect(JSON.stringify({ nearby, profile })).not.toContain("40.73");
    expect(JSON.stringify(me)).not.toContain("priva@example.com");
  });

  it("dev controls and verification simulation cannot be enabled in production", () => {
    expect(isDevClockAllowed("production")).toBe(false);
    expect(isDevClockAllowed("development")).toBe(true);
    expect(canSimulateVerification("production")).toBe(false);
    const real = new Date("2026-12-20T16:00:00.000Z");
    const overridden = resolveNow({
      overrideIso: "2026-12-21T04:30:00.000Z",
      nodeEnv: "production",
      fallback: real,
    });
    expect(overridden.toISOString()).toBe(real.toISOString());
    expect(() => assertDevClockAllowed("production")).toThrow(/disabled in production/);
  });

  it("rejects underage signup and treats 18+ as a separate eligibility gate", async () => {
    await expect(
      signup({
        email: "kid@example.com",
        password: "password12",
        dateOfBirth: "2012-01-01",
        ageConfirmed: true,
        timeZone: TZ,
        now: nightNow(),
      }),
    ).rejects.toMatchObject({ code: "UNDERAGE" });
    expect(isAdult("2008-12-21", nightNow(), TZ)).toBe(false);
  });
});

export type { UserRecord };
