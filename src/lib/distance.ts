const EARTH_RADIUS_MI = 3958.7613;

export function haversineMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function formatDistanceLabel(miles: number): string {
  if (!Number.isFinite(miles) || miles < 0) return "Nearby";
  if (miles < 0.5) return "< 0.5 mi";
  if (miles < 10) {
    const rounded = Math.round(miles * 10) / 10;
    return `${rounded.toFixed(1).replace(/\.0$/, "")} mi`;
  }
  return `${Math.round(miles)} mi`;
}

export function activityLabel(lastActiveAt: string | null, now: Date): {
  label: string;
  onlineNow: boolean;
} {
  if (!lastActiveAt) return { label: "Active earlier tonight", onlineNow: false };
  const deltaMs = now.getTime() - new Date(lastActiveAt).getTime();
  if (deltaMs <= 3 * 60 * 1000) return { label: "Online now", onlineNow: true };
  const minutes = Math.max(1, Math.round(deltaMs / 60000));
  if (minutes < 60) return { label: `Active ${minutes} minutes ago`, onlineNow: false };
  const hours = Math.round(minutes / 60);
  return { label: `Active ${hours}h ago`, onlineNow: false };
}
