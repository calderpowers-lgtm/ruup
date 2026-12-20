import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { dataDir } from "../config";
import type {
  BlockRecord,
  ConversationRecord,
  Gender,
  MessageRecord,
  NightStatusRecord,
  PassRecord,
  PhotoRecord,
  ProfilePrompt,
  ProfileRecord,
  ReportRecord,
  TransIdentity,
  UserRecord,
  VerificationStatus,
} from "../types";
import type { RuupStore, SessionRecord } from "./types";

type SqliteDb = Database.Database;

function parseJsonArray<T>(value: string | null | undefined, fallback: T[]): T[] {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value) as T[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function mapUser(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    dateOfBirth: String(row.date_of_birth),
    ageConfirmedAt: String(row.age_confirmed_at),
    createdAt: String(row.created_at),
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
  };
}

function mapProfile(row: Record<string, unknown>): ProfileRecord {
  return {
    userId: String(row.user_id),
    displayName: String(row.display_name),
    bio: String(row.bio ?? ""),
    gender: String(row.gender) as Gender,
    preferredGenders: parseJsonArray<Gender>(String(row.preferred_genders ?? "[]"), []),
    minAge: Number(row.min_age),
    maxAge: Number(row.max_age),
    maxDistanceMi: Number(row.max_distance_mi),
    timeZone: String(row.time_zone),
    lat: row.lat == null ? null : Number(row.lat),
    lng: row.lng == null ? null : Number(row.lng),
    locationUpdatedAt: row.location_updated_at ? String(row.location_updated_at) : null,
    lastActiveAt: row.last_active_at ? String(row.last_active_at) : null,
    photos: parseJsonArray<string>(String(row.photos ?? "[]"), []),
    prompts: parseJsonArray<ProfilePrompt>(String(row.prompts ?? "[]"), []),
    transgenderIdentity: (String(row.transgender_identity ?? "undisclosed") as TransIdentity) || "undisclosed",
    transFilterConsent: Boolean(row.trans_filter_consent),
    includeTransProfiles: row.include_trans_profiles == null ? true : Boolean(row.include_trans_profiles),
    preferencesComplete: Boolean(row.preferences_complete),
    verificationStatus: (String(row.verification_status ?? "unverified") as VerificationStatus) || "unverified",
    verificationUpdatedAt: row.verification_updated_at ? String(row.verification_updated_at) : null,
    notifyEnabled: Boolean(row.notify_enabled),
    privatePreviews: row.private_previews == null ? true : Boolean(row.private_previews),
    profileComplete: Boolean(row.profile_complete),
  };
}

function mapConversation(row: Record<string, unknown>): ConversationRecord {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    userA: String(row.user_a),
    userB: String(row.user_b),
    initiatorId: String(row.initiator_id),
    status: row.status === "active" ? "active" : "request",
    timeZone: String(row.time_zone),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    lastMessageAt: row.last_message_at ? String(row.last_message_at) : null,
  };
}

function mapMessage(row: Record<string, unknown>): MessageRecord {
  return {
    id: String(row.id),
    conversationId: String(row.conversation_id),
    senderId: String(row.sender_id),
    body: String(row.body),
    createdAt: String(row.created_at),
    deliveredAt: row.delivered_at ? String(row.delivered_at) : null,
    readAt: row.read_at ? String(row.read_at) : null,
  };
}

export class SqliteStore implements RuupStore {
  kind = "sqlite" as const;
  private db: SqliteDb;
  private uploadsDir: string;

  constructor(dbPath?: string) {
    const root = dataDir();
    fs.mkdirSync(root, { recursive: true });
    this.uploadsDir = path.join(root, "uploads");
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    const file = dbPath ?? path.join(root, "ruup.sqlite");
    this.db = new Database(file);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.migrate();
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        date_of_birth TEXT NOT NULL,
        age_confirmed_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS profiles (
        user_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        bio TEXT NOT NULL DEFAULT '',
        gender TEXT NOT NULL,
        preferred_genders TEXT NOT NULL,
        min_age INTEGER NOT NULL,
        max_age INTEGER NOT NULL,
        max_distance_mi REAL NOT NULL,
        time_zone TEXT NOT NULL,
        lat REAL,
        lng REAL,
        location_updated_at TEXT,
        last_active_at TEXT,
        photos TEXT NOT NULL DEFAULT '[]',
        notify_enabled INTEGER NOT NULL DEFAULT 0,
        private_previews INTEGER NOT NULL DEFAULT 1,
        profile_complete INTEGER NOT NULL DEFAULT 0,
        prompts TEXT NOT NULL DEFAULT '[]',
        transgender_identity TEXT NOT NULL DEFAULT 'undisclosed',
        trans_filter_consent INTEGER NOT NULL DEFAULT 0,
        include_trans_profiles INTEGER NOT NULL DEFAULT 1,
        preferences_complete INTEGER NOT NULL DEFAULT 0,
        verification_status TEXT NOT NULL DEFAULT 'unverified',
        verification_updated_at TEXT
      );
      CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        storage_path TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS night_status (
        user_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        is_up INTEGER NOT NULL,
        went_up_at TEXT,
        PRIMARY KEY (user_id, session_id)
      );
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        user_a TEXT NOT NULL,
        user_b TEXT NOT NULL,
        initiator_id TEXT NOT NULL,
        status TEXT NOT NULL,
        time_zone TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        last_message_at TEXT
      );
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL,
        delivered_at TEXT,
        read_at TEXT
      );
      CREATE TABLE IF NOT EXISTS blocks (
        blocker_id TEXT NOT NULL,
        blocked_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (blocker_id, blocked_id)
      );
      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL,
        reported_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        details TEXT NOT NULL,
        evidence_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        retain_until TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS conversation_limits (
        user_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        new_conversations INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, session_id)
      );
      CREATE TABLE IF NOT EXISTS passes (
        passer_id TEXT NOT NULL,
        passed_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (passer_id, passed_id, session_id)
      );
      CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_conversations_users ON conversations (user_a, user_b, session_id);
    `);
    this.ensureColumn("profiles", "prompts", "prompts TEXT NOT NULL DEFAULT '[]'");
    this.ensureColumn("profiles", "transgender_identity", "transgender_identity TEXT NOT NULL DEFAULT 'undisclosed'");
    this.ensureColumn("profiles", "trans_filter_consent", "trans_filter_consent INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("profiles", "include_trans_profiles", "include_trans_profiles INTEGER NOT NULL DEFAULT 1");
    this.ensureColumn("profiles", "preferences_complete", "preferences_complete INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("profiles", "verification_status", "verification_status TEXT NOT NULL DEFAULT 'unverified'");
    this.ensureColumn("profiles", "verification_updated_at", "verification_updated_at TEXT");
  }

  private ensureColumn(table: string, column: string, ddl: string) {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((col) => col.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
    }
  }

  async createUser(user: UserRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO users (id, email, password_hash, date_of_birth, age_confirmed_at, created_at, deleted_at)
         VALUES (@id, @email, @passwordHash, @dateOfBirth, @ageConfirmedAt, @createdAt, @deletedAt)`,
      )
      .run(user);
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare(`SELECT * FROM users WHERE email = ? AND deleted_at IS NULL`)
      .get(email.toLowerCase()) as Record<string, unknown> | undefined;
    return row ? mapUser(row) : null;
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare(`SELECT * FROM users WHERE id = ? AND deleted_at IS NULL`)
      .get(id) as Record<string, unknown> | undefined;
    return row ? mapUser(row) : null;
  }

  async markUserDeleted(id: string, deletedAt: string): Promise<void> {
    this.db.prepare(`UPDATE users SET deleted_at = ?, email = ? WHERE id = ?`).run(
      deletedAt,
      `deleted-${id}@invalid.local`,
      id,
    );
    this.db.prepare(`DELETE FROM profiles WHERE user_id = ?`).run(id);
    this.db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(id);
    this.db.prepare(`DELETE FROM night_status WHERE user_id = ?`).run(id);
  }

  async createSession(session: SessionRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at)
         VALUES (@id, @userId, @tokenHash, @createdAt, @expiresAt)`,
      )
      .run(session);
  }

  async getSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const row = this.db
      .prepare(`SELECT * FROM sessions WHERE token_hash = ?`)
      .get(tokenHash) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      userId: String(row.user_id),
      tokenHash: String(row.token_hash),
      createdAt: String(row.created_at),
      expiresAt: String(row.expires_at),
    };
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
  }

  async deleteSessionsForUser(userId: string): Promise<void> {
    this.db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
  }

  async getProfile(userId: string): Promise<ProfileRecord | null> {
    const row = this.db
      .prepare(`SELECT * FROM profiles WHERE user_id = ?`)
      .get(userId) as Record<string, unknown> | undefined;
    return row ? mapProfile(row) : null;
  }

  async upsertProfile(profile: ProfileRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO profiles (
          user_id, display_name, bio, gender, preferred_genders, min_age, max_age, max_distance_mi,
          time_zone, lat, lng, location_updated_at, last_active_at, photos, notify_enabled,
          private_previews, profile_complete, prompts, transgender_identity, trans_filter_consent,
          include_trans_profiles, preferences_complete, verification_status, verification_updated_at
        ) VALUES (
          @userId, @displayName, @bio, @gender, @preferredGenders, @minAge, @maxAge, @maxDistanceMi,
          @timeZone, @lat, @lng, @locationUpdatedAt, @lastActiveAt, @photos, @notifyEnabled,
          @privatePreviews, @profileComplete, @prompts, @transgenderIdentity, @transFilterConsent,
          @includeTransProfiles, @preferencesComplete, @verificationStatus, @verificationUpdatedAt
        )
        ON CONFLICT(user_id) DO UPDATE SET
          display_name = excluded.display_name,
          bio = excluded.bio,
          gender = excluded.gender,
          preferred_genders = excluded.preferred_genders,
          min_age = excluded.min_age,
          max_age = excluded.max_age,
          max_distance_mi = excluded.max_distance_mi,
          time_zone = excluded.time_zone,
          lat = excluded.lat,
          lng = excluded.lng,
          location_updated_at = excluded.location_updated_at,
          last_active_at = excluded.last_active_at,
          photos = excluded.photos,
          notify_enabled = excluded.notify_enabled,
          private_previews = excluded.private_previews,
          profile_complete = excluded.profile_complete,
          prompts = excluded.prompts,
          transgender_identity = excluded.transgender_identity,
          trans_filter_consent = excluded.trans_filter_consent,
          include_trans_profiles = excluded.include_trans_profiles,
          preferences_complete = excluded.preferences_complete,
          verification_status = excluded.verification_status,
          verification_updated_at = excluded.verification_updated_at`,
      )
      .run({
        ...profile,
        preferredGenders: JSON.stringify(profile.preferredGenders),
        photos: JSON.stringify(profile.photos),
        prompts: JSON.stringify(profile.prompts ?? []),
        transgenderIdentity: profile.transgenderIdentity ?? "undisclosed",
        transFilterConsent: profile.transFilterConsent ? 1 : 0,
        includeTransProfiles: profile.includeTransProfiles === false ? 0 : 1,
        preferencesComplete: profile.preferencesComplete ? 1 : 0,
        verificationStatus: profile.verificationStatus ?? "unverified",
        verificationUpdatedAt: profile.verificationUpdatedAt,
        notifyEnabled: profile.notifyEnabled ? 1 : 0,
        privatePreviews: profile.privatePreviews ? 1 : 0,
        profileComplete: profile.profileComplete ? 1 : 0,
      });
  }

  async listProfiles(): Promise<ProfileRecord[]> {
    const rows = this.db.prepare(`SELECT * FROM profiles`).all() as Record<string, unknown>[];
    return rows.map(mapProfile);
  }

  async savePhoto(photo: PhotoRecord, bytes: Buffer): Promise<void> {
    const filePath = path.join(this.uploadsDir, photo.id);
    fs.writeFileSync(filePath, bytes);
    this.db
      .prepare(
        `INSERT INTO photos (id, user_id, mime_type, storage_path, created_at)
         VALUES (@id, @userId, @mimeType, @storagePath, @createdAt)`,
      )
      .run({ ...photo, storagePath: filePath });
  }

  async getPhoto(id: string): Promise<(PhotoRecord & { bytes: Buffer }) | null> {
    const row = this.db.prepare(`SELECT * FROM photos WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;
    const storagePath = String(row.storage_path);
    if (!fs.existsSync(storagePath)) return null;
    return {
      id: String(row.id),
      userId: String(row.user_id),
      mimeType: String(row.mime_type),
      storagePath,
      createdAt: String(row.created_at),
      bytes: fs.readFileSync(storagePath),
    };
  }

  async deletePhoto(id: string): Promise<void> {
    const photo = await this.getPhoto(id);
    if (photo && fs.existsSync(photo.storagePath)) fs.unlinkSync(photo.storagePath);
    this.db.prepare(`DELETE FROM photos WHERE id = ?`).run(id);
  }

  async setNightStatus(status: NightStatusRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO night_status (user_id, session_id, is_up, went_up_at)
         VALUES (@userId, @sessionId, @isUp, @wentUpAt)
         ON CONFLICT(user_id, session_id) DO UPDATE SET
           is_up = excluded.is_up,
           went_up_at = excluded.went_up_at`,
      )
      .run({ ...status, isUp: status.isUp ? 1 : 0 });
  }

  async getNightStatus(userId: string, sessionId: string): Promise<NightStatusRecord | null> {
    const row = this.db
      .prepare(`SELECT * FROM night_status WHERE user_id = ? AND session_id = ?`)
      .get(userId, sessionId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      userId: String(row.user_id),
      sessionId: String(row.session_id),
      isUp: Boolean(row.is_up),
      wentUpAt: row.went_up_at ? String(row.went_up_at) : null,
    };
  }

  async listUpUserIds(sessionId: string): Promise<string[]> {
    const rows = this.db
      .prepare(`SELECT user_id FROM night_status WHERE session_id = ? AND is_up = 1`)
      .all(sessionId) as Array<{ user_id: string }>;
    return rows.map((row) => row.user_id);
  }

  async clearNightStatusBefore(sessionId: string): Promise<void> {
    this.db.prepare(`DELETE FROM night_status WHERE session_id < ?`).run(sessionId);
  }

  async addPass(pass: PassRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO passes (passer_id, passed_id, session_id, created_at)
         VALUES (@passerId, @passedId, @sessionId, @createdAt)`,
      )
      .run(pass);
  }

  async listPassedIds(passerId: string, sessionId: string): Promise<string[]> {
    const rows = this.db
      .prepare(`SELECT passed_id FROM passes WHERE passer_id = ? AND session_id = ?`)
      .all(passerId, sessionId) as Array<{ passed_id: string }>;
    return rows.map((row) => row.passed_id);
  }

  async getLastPass(passerId: string, sessionId: string): Promise<PassRecord | null> {
    const row = this.db
      .prepare(
        `SELECT * FROM passes WHERE passer_id = ? AND session_id = ? ORDER BY created_at DESC LIMIT 1`,
      )
      .get(passerId, sessionId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      passerId: String(row.passer_id),
      passedId: String(row.passed_id),
      sessionId: String(row.session_id),
      createdAt: String(row.created_at),
    };
  }

  async removePass(passerId: string, passedId: string, sessionId: string): Promise<void> {
    this.db
      .prepare(`DELETE FROM passes WHERE passer_id = ? AND passed_id = ? AND session_id = ?`)
      .run(passerId, passedId, sessionId);
  }

  async clearPassesForSession(sessionId: string): Promise<void> {
    this.db.prepare(`DELETE FROM passes WHERE session_id = ?`).run(sessionId);
  }

  async clearPassesBefore(sessionId: string): Promise<void> {
    this.db.prepare(`DELETE FROM passes WHERE session_id < ?`).run(sessionId);
  }

  async clearPassesForUser(passerId: string, sessionId: string): Promise<void> {
    this.db.prepare(`DELETE FROM passes WHERE passer_id = ? AND session_id = ?`).run(passerId, sessionId);
  }

  async clearPassesForUserBefore(passerId: string, sessionId: string): Promise<void> {
    this.db.prepare(`DELETE FROM passes WHERE passer_id = ? AND session_id < ?`).run(passerId, sessionId);
  }

  async createConversation(conversation: ConversationRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO conversations (
          id, session_id, user_a, user_b, initiator_id, status, time_zone, created_at, expires_at, last_message_at
        ) VALUES (
          @id, @sessionId, @userA, @userB, @initiatorId, @status, @timeZone, @createdAt, @expiresAt, @lastMessageAt
        )`,
      )
      .run(conversation);
  }

  async getConversation(id: string): Promise<ConversationRecord | null> {
    const row = this.db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? mapConversation(row) : null;
  }

  async findConversation(
    sessionId: string,
    userA: string,
    userB: string,
  ): Promise<ConversationRecord | null> {
    const [left, right] = userA < userB ? [userA, userB] : [userB, userA];
    const row = this.db
      .prepare(
        `SELECT * FROM conversations WHERE session_id = ? AND user_a = ? AND user_b = ?`,
      )
      .get(sessionId, left, right) as Record<string, unknown> | undefined;
    return row ? mapConversation(row) : null;
  }

  async listConversationsForUser(userId: string): Promise<ConversationRecord[]> {
    const rows = this.db
      .prepare(
        `SELECT * FROM conversations WHERE user_a = ? OR user_b = ? ORDER BY last_message_at DESC`,
      )
      .all(userId, userId) as Record<string, unknown>[];
    return rows.map(mapConversation);
  }

  async updateConversation(conversation: ConversationRecord): Promise<void> {
    this.db
      .prepare(
        `UPDATE conversations SET status = @status, last_message_at = @lastMessageAt WHERE id = @id`,
      )
      .run(conversation);
  }

  async deleteConversation(id: string): Promise<void> {
    this.db.prepare(`DELETE FROM messages WHERE conversation_id = ?`).run(id);
    this.db.prepare(`DELETE FROM conversations WHERE id = ?`).run(id);
  }

  async addMessage(message: MessageRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO messages (id, conversation_id, sender_id, body, created_at, delivered_at, read_at)
         VALUES (@id, @conversationId, @senderId, @body, @createdAt, @deliveredAt, @readAt)`,
      )
      .run(message);
  }

  async listMessages(conversationId: string): Promise<MessageRecord[]> {
    const rows = this.db
      .prepare(`SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`)
      .all(conversationId) as Record<string, unknown>[];
    return rows.map(mapMessage);
  }

  async updateMessage(message: MessageRecord): Promise<void> {
    this.db
      .prepare(`UPDATE messages SET delivered_at = @deliveredAt, read_at = @readAt WHERE id = @id`)
      .run(message);
  }

  async addBlock(block: BlockRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at)
         VALUES (@blockerId, @blockedId, @createdAt)`,
      )
      .run(block);
  }

  async removeBlock(blockerId: string, blockedId: string): Promise<void> {
    this.db
      .prepare(`DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?`)
      .run(blockerId, blockedId);
  }

  async isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
    const row = this.db
      .prepare(
        `SELECT 1 FROM blocks
         WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
         LIMIT 1`,
      )
      .get(userA, userB, userB, userA);
    return Boolean(row);
  }

  async listBlockedIds(userId: string): Promise<string[]> {
    const rows = this.db
      .prepare(
        `SELECT blocked_id AS id FROM blocks WHERE blocker_id = ?
         UNION
         SELECT blocker_id AS id FROM blocks WHERE blocked_id = ?`,
      )
      .all(userId, userId) as Array<{ id: string }>;
    return rows.map((row) => row.id);
  }

  async addReport(report: ReportRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO reports (
          id, reporter_id, reported_id, reason, details, evidence_json, created_at, retain_until
        ) VALUES (
          @id, @reporterId, @reportedId, @reason, @details, @evidenceJson, @createdAt, @retainUntil
        )`,
      )
      .run(report);
  }

  async listReports(): Promise<ReportRecord[]> {
    const rows = this.db.prepare(`SELECT * FROM reports`).all() as Record<string, unknown>[];
    return rows.map((row) => ({
      id: String(row.id),
      reporterId: String(row.reporter_id),
      reportedId: String(row.reported_id),
      reason: String(row.reason),
      details: String(row.details ?? ""),
      evidenceJson: String(row.evidence_json),
      createdAt: String(row.created_at),
      retainUntil: String(row.retain_until),
    }));
  }

  async purgeExpiredReports(nowIso: string): Promise<number> {
    const result = this.db.prepare(`DELETE FROM reports WHERE retain_until <= ?`).run(nowIso);
    return result.changes;
  }

  async getNewConversationCount(userId: string, sessionId: string): Promise<number> {
    const row = this.db
      .prepare(
        `SELECT new_conversations FROM conversation_limits WHERE user_id = ? AND session_id = ?`,
      )
      .get(userId, sessionId) as { new_conversations: number } | undefined;
    return row?.new_conversations ?? 0;
  }

  async incrementNewConversationCount(userId: string, sessionId: string): Promise<number> {
    this.db
      .prepare(
        `INSERT INTO conversation_limits (user_id, session_id, new_conversations)
         VALUES (?, ?, 1)
         ON CONFLICT(user_id, session_id) DO UPDATE SET
           new_conversations = new_conversations + 1`,
      )
      .run(userId, sessionId);
    return this.getNewConversationCount(userId, sessionId);
  }

  async expireNight(nowIso: string): Promise<{ conversations: number; nightStatuses: number }> {
    const expired = this.db
      .prepare(`SELECT id FROM conversations WHERE expires_at <= ?`)
      .all(nowIso) as Array<{ id: string }>;
    const deleteMessages = this.db.prepare(`DELETE FROM messages WHERE conversation_id = ?`);
    const deleteConversation = this.db.prepare(`DELETE FROM conversations WHERE id = ?`);
    const tx = this.db.transaction(() => {
      for (const row of expired) {
        deleteMessages.run(row.id);
        deleteConversation.run(row.id);
      }
    });
    tx();
    return { conversations: expired.length, nightStatuses: 0 };
  }
}
