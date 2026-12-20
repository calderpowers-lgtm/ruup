import { createClient, type SupabaseClient } from "@supabase/supabase-js";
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

function adminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured.");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function mapUser(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash ?? ""),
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
    preferredGenders: (row.preferred_genders as Gender[]) ?? [],
    minAge: Number(row.min_age),
    maxAge: Number(row.max_age),
    maxDistanceMi: Number(row.max_distance_mi),
    timeZone: String(row.time_zone),
    lat: row.lat == null ? null : Number(row.lat),
    lng: row.lng == null ? null : Number(row.lng),
    locationUpdatedAt: row.location_updated_at ? String(row.location_updated_at) : null,
    lastActiveAt: row.last_active_at ? String(row.last_active_at) : null,
    photos: (row.photos as string[]) ?? [],
    prompts: (row.prompts as ProfilePrompt[]) ?? [],
    transgenderIdentity: ((row.transgender_identity as TransIdentity) ?? "undisclosed"),
    transFilterConsent: Boolean(row.trans_filter_consent),
    includeTransProfiles: row.include_trans_profiles == null ? true : Boolean(row.include_trans_profiles),
    preferencesComplete: Boolean(row.preferences_complete),
    verificationStatus: ((row.verification_status as VerificationStatus) ?? "unverified"),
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

export class SupabaseStore implements RuupStore {
  kind = "supabase" as const;
  private client: SupabaseClient;

  constructor(client?: SupabaseClient) {
    this.client = client ?? adminClient();
  }

  async createUser(user: UserRecord): Promise<void> {
    const { error } = await this.client.from("ruup_users").insert({
      id: user.id,
      email: user.email,
      password_hash: user.passwordHash,
      date_of_birth: user.dateOfBirth,
      age_confirmed_at: user.ageConfirmedAt,
      created_at: user.createdAt,
      deleted_at: user.deletedAt,
    });
    if (error) throw error;
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const { data, error } = await this.client
      .from("ruup_users")
      .select("*")
      .eq("email", email.toLowerCase())
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw error;
    return data ? mapUser(data) : null;
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    const { data, error } = await this.client
      .from("ruup_users")
      .select("*")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw error;
    return data ? mapUser(data) : null;
  }

  async markUserDeleted(id: string, deletedAt: string): Promise<void> {
    await this.client
      .from("ruup_users")
      .update({ deleted_at: deletedAt, email: `deleted-${id}@invalid.local` })
      .eq("id", id);
    await this.client.from("ruup_profiles").delete().eq("user_id", id);
    await this.client.from("ruup_sessions").delete().eq("user_id", id);
    await this.client.from("ruup_night_status").delete().eq("user_id", id);
  }

  async createSession(session: SessionRecord): Promise<void> {
    const { error } = await this.client.from("ruup_sessions").insert({
      id: session.id,
      user_id: session.userId,
      token_hash: session.tokenHash,
      created_at: session.createdAt,
      expires_at: session.expiresAt,
    });
    if (error) throw error;
  }

  async getSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const { data, error } = await this.client
      .from("ruup_sessions")
      .select("*")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      id: String(data.id),
      userId: String(data.user_id),
      tokenHash: String(data.token_hash),
      createdAt: String(data.created_at),
      expiresAt: String(data.expires_at),
    };
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.client.from("ruup_sessions").delete().eq("token_hash", tokenHash);
  }

  async deleteSessionsForUser(userId: string): Promise<void> {
    await this.client.from("ruup_sessions").delete().eq("user_id", userId);
  }

  async getProfile(userId: string): Promise<ProfileRecord | null> {
    const { data, error } = await this.client
      .from("ruup_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data ? mapProfile(data) : null;
  }

  async upsertProfile(profile: ProfileRecord): Promise<void> {
    const { error } = await this.client.from("ruup_profiles").upsert({
      user_id: profile.userId,
      display_name: profile.displayName,
      bio: profile.bio,
      gender: profile.gender,
      preferred_genders: profile.preferredGenders,
      min_age: profile.minAge,
      max_age: profile.maxAge,
      max_distance_mi: profile.maxDistanceMi,
      time_zone: profile.timeZone,
      lat: profile.lat,
      lng: profile.lng,
      location_updated_at: profile.locationUpdatedAt,
      last_active_at: profile.lastActiveAt,
      photos: profile.photos,
      prompts: profile.prompts,
      transgender_identity: profile.transgenderIdentity,
      trans_filter_consent: profile.transFilterConsent,
      include_trans_profiles: profile.includeTransProfiles,
      preferences_complete: profile.preferencesComplete,
      verification_status: profile.verificationStatus,
      verification_updated_at: profile.verificationUpdatedAt,
      notify_enabled: profile.notifyEnabled,
      private_previews: profile.privatePreviews,
      profile_complete: profile.profileComplete,
    });
    if (error) throw error;
  }

  async listProfiles(): Promise<ProfileRecord[]> {
    const { data, error } = await this.client.from("ruup_profiles").select("*");
    if (error) throw error;
    return (data ?? []).map(mapProfile);
  }

  async savePhoto(photo: PhotoRecord, bytes: Buffer): Promise<void> {
    const { error: uploadError } = await this.client.storage
      .from("ruup-photos")
      .upload(photo.storagePath, bytes, { contentType: photo.mimeType, upsert: true });
    if (uploadError) throw uploadError;
    const { error } = await this.client.from("ruup_photos").insert({
      id: photo.id,
      user_id: photo.userId,
      mime_type: photo.mimeType,
      storage_path: photo.storagePath,
      created_at: photo.createdAt,
    });
    if (error) throw error;
  }

  async getPhoto(id: string): Promise<(PhotoRecord & { bytes: Buffer }) | null> {
    const { data, error } = await this.client.from("ruup_photos").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const download = await this.client.storage.from("ruup-photos").download(String(data.storage_path));
    if (download.error || !download.data) return null;
    const bytes = Buffer.from(await download.data.arrayBuffer());
    return {
      id: String(data.id),
      userId: String(data.user_id),
      mimeType: String(data.mime_type),
      storagePath: String(data.storage_path),
      createdAt: String(data.created_at),
      bytes,
    };
  }

  async deletePhoto(id: string): Promise<void> {
    const photo = await this.getPhoto(id);
    if (photo) {
      await this.client.storage.from("ruup-photos").remove([photo.storagePath]);
    }
    await this.client.from("ruup_photos").delete().eq("id", id);
  }

  async setNightStatus(status: NightStatusRecord): Promise<void> {
    const { error } = await this.client.from("ruup_night_status").upsert({
      user_id: status.userId,
      session_id: status.sessionId,
      is_up: status.isUp,
      went_up_at: status.wentUpAt,
    });
    if (error) throw error;
  }

  async getNightStatus(userId: string, sessionId: string): Promise<NightStatusRecord | null> {
    const { data, error } = await this.client
      .from("ruup_night_status")
      .select("*")
      .eq("user_id", userId)
      .eq("session_id", sessionId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      userId: String(data.user_id),
      sessionId: String(data.session_id),
      isUp: Boolean(data.is_up),
      wentUpAt: data.went_up_at ? String(data.went_up_at) : null,
    };
  }

  async listUpUserIds(sessionId: string): Promise<string[]> {
    const { data, error } = await this.client
      .from("ruup_night_status")
      .select("user_id")
      .eq("session_id", sessionId)
      .eq("is_up", true);
    if (error) throw error;
    return (data ?? []).map((row) => String(row.user_id));
  }

  async clearNightStatusBefore(sessionId: string): Promise<void> {
    await this.client.from("ruup_night_status").delete().lt("session_id", sessionId);
  }

  async addPass(pass: PassRecord): Promise<void> {
    await this.client.from("ruup_passes").upsert({
      passer_id: pass.passerId,
      passed_id: pass.passedId,
      session_id: pass.sessionId,
      created_at: pass.createdAt,
    });
  }

  async listPassedIds(passerId: string, sessionId: string): Promise<string[]> {
    const { data } = await this.client
      .from("ruup_passes")
      .select("passed_id")
      .eq("passer_id", passerId)
      .eq("session_id", sessionId);
    return (data ?? []).map((row) => String(row.passed_id));
  }

  async getLastPass(passerId: string, sessionId: string): Promise<PassRecord | null> {
    const { data } = await this.client
      .from("ruup_passes")
      .select("*")
      .eq("passer_id", passerId)
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return null;
    return {
      passerId: String(data.passer_id),
      passedId: String(data.passed_id),
      sessionId: String(data.session_id),
      createdAt: String(data.created_at),
    };
  }

  async removePass(passerId: string, passedId: string, sessionId: string): Promise<void> {
    await this.client
      .from("ruup_passes")
      .delete()
      .eq("passer_id", passerId)
      .eq("passed_id", passedId)
      .eq("session_id", sessionId);
  }

  async clearPassesForSession(sessionId: string): Promise<void> {
    await this.client.from("ruup_passes").delete().eq("session_id", sessionId);
  }

  async clearPassesBefore(sessionId: string): Promise<void> {
    await this.client.from("ruup_passes").delete().lt("session_id", sessionId);
  }

  async clearPassesForUser(passerId: string, sessionId: string): Promise<void> {
    await this.client.from("ruup_passes").delete().eq("passer_id", passerId).eq("session_id", sessionId);
  }

  async clearPassesForUserBefore(passerId: string, sessionId: string): Promise<void> {
    await this.client.from("ruup_passes").delete().eq("passer_id", passerId).lt("session_id", sessionId);
  }

  async createConversation(conversation: ConversationRecord): Promise<void> {
    const { error } = await this.client.from("ruup_conversations").insert({
      id: conversation.id,
      session_id: conversation.sessionId,
      user_a: conversation.userA,
      user_b: conversation.userB,
      initiator_id: conversation.initiatorId,
      status: conversation.status,
      time_zone: conversation.timeZone,
      created_at: conversation.createdAt,
      expires_at: conversation.expiresAt,
      last_message_at: conversation.lastMessageAt,
    });
    if (error) throw error;
  }

  async getConversation(id: string): Promise<ConversationRecord | null> {
    const { data, error } = await this.client
      .from("ruup_conversations")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? mapConversation(data) : null;
  }

  async findConversation(
    sessionId: string,
    userA: string,
    userB: string,
  ): Promise<ConversationRecord | null> {
    const [left, right] = userA < userB ? [userA, userB] : [userB, userA];
    const { data, error } = await this.client
      .from("ruup_conversations")
      .select("*")
      .eq("session_id", sessionId)
      .eq("user_a", left)
      .eq("user_b", right)
      .maybeSingle();
    if (error) throw error;
    return data ? mapConversation(data) : null;
  }

  async listConversationsForUser(userId: string): Promise<ConversationRecord[]> {
    const { data, error } = await this.client
      .from("ruup_conversations")
      .select("*")
      .or(`user_a.eq.${userId},user_b.eq.${userId}`)
      .order("last_message_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapConversation);
  }

  async updateConversation(conversation: ConversationRecord): Promise<void> {
    await this.client
      .from("ruup_conversations")
      .update({ status: conversation.status, last_message_at: conversation.lastMessageAt })
      .eq("id", conversation.id);
  }

  async deleteConversation(id: string): Promise<void> {
    await this.client.from("ruup_messages").delete().eq("conversation_id", id);
    await this.client.from("ruup_conversations").delete().eq("id", id);
  }

  async addMessage(message: MessageRecord): Promise<void> {
    const { error } = await this.client.from("ruup_messages").insert({
      id: message.id,
      conversation_id: message.conversationId,
      sender_id: message.senderId,
      body: message.body,
      created_at: message.createdAt,
      delivered_at: message.deliveredAt,
      read_at: message.readAt,
    });
    if (error) throw error;
  }

  async listMessages(conversationId: string): Promise<MessageRecord[]> {
    const { data, error } = await this.client
      .from("ruup_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapMessage);
  }

  async updateMessage(message: MessageRecord): Promise<void> {
    await this.client
      .from("ruup_messages")
      .update({ delivered_at: message.deliveredAt, read_at: message.readAt })
      .eq("id", message.id);
  }

  async addBlock(block: BlockRecord): Promise<void> {
    await this.client.from("ruup_blocks").upsert({
      blocker_id: block.blockerId,
      blocked_id: block.blockedId,
      created_at: block.createdAt,
    });
  }

  async removeBlock(blockerId: string, blockedId: string): Promise<void> {
    await this.client.from("ruup_blocks").delete().eq("blocker_id", blockerId).eq("blocked_id", blockedId);
  }

  async isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
    const { data, error } = await this.client
      .from("ruup_blocks")
      .select("blocker_id")
      .or(
        `and(blocker_id.eq.${userA},blocked_id.eq.${userB}),and(blocker_id.eq.${userB},blocked_id.eq.${userA})`,
      )
      .limit(1);
    if (error) throw error;
    return Boolean(data && data.length);
  }

  async listBlockedIds(userId: string): Promise<string[]> {
    const { data, error } = await this.client
      .from("ruup_blocks")
      .select("blocker_id, blocked_id")
      .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);
    if (error) throw error;
    const ids = new Set<string>();
    for (const row of data ?? []) {
      ids.add(row.blocker_id === userId ? String(row.blocked_id) : String(row.blocker_id));
    }
    return [...ids];
  }

  async addReport(report: ReportRecord): Promise<void> {
    const { error } = await this.client.from("ruup_reports").insert({
      id: report.id,
      reporter_id: report.reporterId,
      reported_id: report.reportedId,
      reason: report.reason,
      details: report.details,
      evidence_json: report.evidenceJson,
      created_at: report.createdAt,
      retain_until: report.retainUntil,
    });
    if (error) throw error;
  }

  async listReports(): Promise<ReportRecord[]> {
    const { data, error } = await this.client.from("ruup_reports").select("*");
    if (error) throw error;
    return (data ?? []).map((row) => ({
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
    const { data, error } = await this.client
      .from("ruup_reports")
      .delete()
      .lte("retain_until", nowIso)
      .select("id");
    if (error) throw error;
    return data?.length ?? 0;
  }

  async getNewConversationCount(userId: string, sessionId: string): Promise<number> {
    const { data } = await this.client
      .from("ruup_conversation_limits")
      .select("new_conversations")
      .eq("user_id", userId)
      .eq("session_id", sessionId)
      .maybeSingle();
    return Number(data?.new_conversations ?? 0);
  }

  async incrementNewConversationCount(userId: string, sessionId: string): Promise<number> {
    const current = await this.getNewConversationCount(userId, sessionId);
    const next = current + 1;
    await this.client.from("ruup_conversation_limits").upsert({
      user_id: userId,
      session_id: sessionId,
      new_conversations: next,
    });
    return next;
  }

  async expireNight(nowIso: string): Promise<{ conversations: number; nightStatuses: number }> {
    const { data } = await this.client.from("ruup_conversations").select("id").lte("expires_at", nowIso);
    const ids = (data ?? []).map((row) => String(row.id));
    for (const id of ids) {
      await this.deleteConversation(id);
    }
    return { conversations: ids.length, nightStatuses: 0 };
  }
}
