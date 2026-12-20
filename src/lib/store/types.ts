import type {
  BlockRecord,
  ConversationRecord,
  MessageRecord,
  NightStatusRecord,
  PassRecord,
  PhotoRecord,
  ProfileRecord,
  ReportRecord,
  UserRecord,
} from "../types";

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
}

export interface RuupStore {
  kind: "sqlite" | "supabase";
  createUser(user: UserRecord): Promise<void>;
  getUserByEmail(email: string): Promise<UserRecord | null>;
  getUserById(id: string): Promise<UserRecord | null>;
  markUserDeleted(id: string, deletedAt: string): Promise<void>;
  createSession(session: SessionRecord): Promise<void>;
  getSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  deleteSessionsForUser(userId: string): Promise<void>;
  getProfile(userId: string): Promise<ProfileRecord | null>;
  upsertProfile(profile: ProfileRecord): Promise<void>;
  listProfiles(): Promise<ProfileRecord[]>;
  savePhoto(photo: PhotoRecord, bytes: Buffer): Promise<void>;
  getPhoto(id: string): Promise<(PhotoRecord & { bytes: Buffer }) | null>;
  deletePhoto(id: string): Promise<void>;
  setNightStatus(status: NightStatusRecord): Promise<void>;
  getNightStatus(userId: string, sessionId: string): Promise<NightStatusRecord | null>;
  listUpUserIds(sessionId: string): Promise<string[]>;
  clearNightStatusBefore(sessionId: string): Promise<void>;
  addPass(pass: PassRecord): Promise<void>;
  listPassedIds(passerId: string, sessionId: string): Promise<string[]>;
  getLastPass(passerId: string, sessionId: string): Promise<PassRecord | null>;
  removePass(passerId: string, passedId: string, sessionId: string): Promise<void>;
  clearPassesForSession(sessionId: string): Promise<void>;
  clearPassesBefore(sessionId: string): Promise<void>;
  clearPassesForUser(passerId: string, sessionId: string): Promise<void>;
  clearPassesForUserBefore(passerId: string, sessionId: string): Promise<void>;
  createConversation(conversation: ConversationRecord): Promise<void>;
  getConversation(id: string): Promise<ConversationRecord | null>;
  findConversation(
    sessionId: string,
    userA: string,
    userB: string,
  ): Promise<ConversationRecord | null>;
  listConversationsForUser(userId: string): Promise<ConversationRecord[]>;
  updateConversation(conversation: ConversationRecord): Promise<void>;
  deleteConversation(id: string): Promise<void>;
  addMessage(message: MessageRecord): Promise<void>;
  listMessages(conversationId: string): Promise<MessageRecord[]>;
  updateMessage(message: MessageRecord): Promise<void>;
  addBlock(block: BlockRecord): Promise<void>;
  removeBlock(blockerId: string, blockedId: string): Promise<void>;
  isBlockedEitherWay(userA: string, userB: string): Promise<boolean>;
  listBlockedIds(userId: string): Promise<string[]>;
  addReport(report: ReportRecord): Promise<void>;
  listReports(): Promise<ReportRecord[]>;
  purgeExpiredReports(nowIso: string): Promise<number>;
  getNewConversationCount(userId: string, sessionId: string): Promise<number>;
  incrementNewConversationCount(userId: string, sessionId: string): Promise<number>;
  expireNight(nowIso: string): Promise<{ conversations: number; nightStatuses: number }>;
}
