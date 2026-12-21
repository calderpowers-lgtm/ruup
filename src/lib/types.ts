export type Gender = "woman" | "man" | "nonbinary" | "other";

export const GENDERS: Gender[] = ["woman", "man", "nonbinary", "other"];

export const GENDER_LABELS: Record<Gender, string> = {
  woman: "Woman",
  man: "Man",
  nonbinary: "Nonbinary",
  other: "Other",
};

export type TransIdentity = "yes" | "no" | "undisclosed";
export type VerificationStatus = "unverified" | "pending" | "approved" | "failed" | "retry";
export type ConversationStatus = "request" | "active";
export type DeliveryState = "sent" | "delivered" | "read";
export type NightPhase = "open" | "closed";

export const TONIGHT_VIBES = ["Grab a drink", "Late food", "Still out", "Night walk", "Stay in"] as const;
export type TonightVibe = (typeof TONIGHT_VIBES)[number];

export const NEIGHBORHOODS = [
  "Lower East Side",
  "West Village",
  "Williamsburg",
  "SoHo",
  "East Village",
  "Greenpoint",
  "Chelsea",
  "Brooklyn Heights",
] as const;

export interface ProfilePrompt {
  prompt: string;
  answer: string;
}

export interface NightSession {
  phase: NightPhase;
  sessionId: string | null;
  timeZone: string;
  localDate: string;
  localTime: string;
  opensAt: string;
  closesAt: string;
  msUntilOpen: number;
  msUntilClose: number;
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  dateOfBirth: string;
  ageConfirmedAt: string;
  createdAt: string;
  deletedAt: string | null;
}

export interface ProfileRecord {
  userId: string;
  displayName: string;
  bio: string;
  gender: Gender;
  preferredGenders: Gender[];
  minAge: number;
  maxAge: number;
  maxDistanceMi: number;
  timeZone: string;
  lat: number | null;
  lng: number | null;
  locationUpdatedAt: string | null;
  lastActiveAt: string | null;
  photos: string[];
  prompts: ProfilePrompt[];
  transgenderIdentity: TransIdentity;
  transFilterConsent: boolean;
  includeTransProfiles: boolean;
  preferencesComplete: boolean;
  verificationStatus: VerificationStatus;
  verificationUpdatedAt: string | null;
  notifyEnabled: boolean;
  privatePreviews: boolean;
  profileComplete: boolean;
  maxIncomingRequestsPerHour?: number | null;
  requirePromptReply?: boolean;
  tonightVibe?: TonightVibe | null;
  tonightNote?: string;
  neighborhood?: string;
  goingOutTonight?: boolean;
  pingAtTen?: boolean;
}

export interface PhotoRecord {
  id: string;
  userId: string;
  mimeType: string;
  storagePath: string;
  createdAt: string;
}

export interface NightStatusRecord {
  userId: string;
  sessionId: string;
  isUp: boolean;
  wentUpAt: string | null;
}

export interface PassRecord {
  passerId: string;
  passedId: string;
  sessionId: string;
  createdAt: string;
}

export interface ConversationRecord {
  id: string;
  sessionId: string;
  userA: string;
  userB: string;
  initiatorId: string;
  status: ConversationStatus;
  timeZone: string;
  createdAt: string;
  expiresAt: string;
  lastMessageAt: string | null;
  keptPastMorning?: boolean;
  keepRequestedBy?: string[];
}

export type SpotInviteStatus = "pending" | "in" | "another";

export interface SpotInvite {
  name: string;
  neighborhood: string;
  when: string;
  status: SpotInviteStatus;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  deliveredAt: string | null;
  readAt: string | null;
  kind?: "text" | "spot";
  spot?: SpotInvite;
}

export interface BlockRecord {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reportedId: string;
  reason: string;
  details: string;
  evidenceJson: string;
  createdAt: string;
  retainUntil: string;
}

export interface PublicProfile {
  id: string;
  displayName: string;
  age: number;
  bio: string;
  gender: Gender;
  photos: string[];
  prompts: ProfilePrompt[];
  verified: boolean;
  fictional?: boolean;
  distanceLabel?: string;
  activityLabel?: string;
  onlineNow?: boolean;
  requirePromptReply?: boolean;
  tonightVibe?: TonightVibe | null;
  tonightNote?: string;
  neighborhood?: string;
}

export interface MeResponse {
  id: string;
  displayName: string;
  age: number;
  bio: string;
  gender: Gender;
  preferredGenders: Gender[];
  minAge: number;
  maxAge: number;
  maxDistanceMi: number;
  timeZone: string;
  photos: string[];
  prompts: ProfilePrompt[];
  transgenderIdentity: TransIdentity;
  transFilterConsent: boolean;
  includeTransProfiles: boolean;
  preferencesComplete: boolean;
  verificationStatus: VerificationStatus;
  verified: boolean;
  notifyEnabled: boolean;
  privatePreviews: boolean;
  profileComplete: boolean;
  maxIncomingRequestsPerHour?: number | null;
  requirePromptReply?: boolean;
  tonightVibe?: TonightVibe | null;
  tonightNote?: string;
  neighborhood?: string;
  goingOutTonight?: boolean;
  pingAtTen?: boolean;
  nearbyOnline?: number;
  goingOutCount?: number;
  hasLocation: boolean;
  onDanceFloor: boolean;
  canJoinDanceFloor: boolean;
  night: NightSession;
  unreadCount: number;
  requestCount: number;
  onlineNow: boolean;
  activityLabel: string;
}

export interface InboxItem {
  id: string;
  otherUser: PublicProfile;
  status: ConversationStatus;
  lastMessage: string;
  lastMessageAt: string | null;
  unreadCount: number;
  expiresAt: string;
  initiatorId: string;
  keptPastMorning?: boolean;
}

export interface ConversationView {
  id: string;
  status: ConversationStatus;
  otherUser: PublicProfile;
  initiatorId: string;
  expiresAt: string;
  serverNow: string;
  canSend: boolean;
  restriction: string | null;
  keptPastMorning?: boolean;
  canKeep?: boolean;
  messages: Array<{
    id: string;
    senderId: string;
    body: string;
    createdAt: string;
    delivery: DeliveryState;
    mine: boolean;
    kind?: "text" | "spot";
    spot?: SpotInvite;
  }>;
}

export const PROFILE_PROMPTS = [
  "Tonight I am looking for",
  "A perfect late plan is",
  "You should know",
  "Meet me if",
];
