import type { Gender, ProfileRecord, TransIdentity } from "./types";

type Prefs = Pick<
  ProfileRecord,
  | "gender"
  | "preferredGenders"
  | "minAge"
  | "maxAge"
  | "transgenderIdentity"
  | "transFilterConsent"
  | "includeTransProfiles"
>;

function identityAvailableForFilter(profile: Prefs): TransIdentity | "unavailable" {
  if (!profile.transFilterConsent) return "unavailable";
  if (profile.transgenderIdentity === "undisclosed") return "unavailable";
  return profile.transgenderIdentity;
}

function acceptsCandidate(viewer: Prefs, candidate: Prefs): boolean {
  if (!viewer.preferredGenders.includes(candidate.gender)) return false;
  const identity = identityAvailableForFilter(candidate);
  if (!viewer.includeTransProfiles) {
    // Undisclosed or unconsented identity must never be treated as confirmed cisgender.
    if (identity !== "no") return false;
  }
  return true;
}

export function mutuallyCompatible(
  a: Prefs,
  b: Prefs,
  ageA: number,
  ageB: number,
): boolean {
  if (!acceptsCandidate(a, b) || !acceptsCandidate(b, a)) return false;
  if (ageB < a.minAge || ageB > a.maxAge) return false;
  if (ageA < b.minAge || ageA > b.maxAge) return false;
  return true;
}

export function normalizeGenders(values: unknown): Gender[] {
  const allowed: Gender[] = ["woman", "man", "nonbinary", "other"];
  if (!Array.isArray(values)) return [];
  return allowed.filter((gender) => values.includes(gender));
}

export function straightPreset(gender: Gender): Gender[] | null {
  if (gender === "woman") return ["man"];
  if (gender === "man") return ["woman"];
  return null;
}

export function normalizeTransIdentity(value: unknown): TransIdentity {
  if (value === "yes" || value === "no" || value === "undisclosed") return value;
  return "undisclosed";
}
