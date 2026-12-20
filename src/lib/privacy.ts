const FORBIDDEN_KEYS = [
  "dateOfBirth",
  "date_of_birth",
  "dob",
  "email",
  "password",
  "passwordHash",
  "password_hash",
  "lat",
  "lng",
  "latitude",
  "longitude",
  "coords",
  "coordinates",
  "exactLocation",
];

export function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
    return keys;
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      keys.add(key);
      collectKeys(nested, keys);
    }
  }
  return keys;
}

export function assertNoPrivateFields(payload: unknown): void {
  const keys = collectKeys(payload);
  for (const forbidden of FORBIDDEN_KEYS) {
    if (keys.has(forbidden)) {
      throw new Error(`Private field leaked: ${forbidden}`);
    }
  }
}

export function stripPrivate<T>(payload: T): T {
  return JSON.parse(JSON.stringify(payload)) as T;
}
