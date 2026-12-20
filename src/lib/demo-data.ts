export const DEMO_PEOPLE = [
  {
    id: "demo-mira",
    displayName: "Mira",
    age: 27,
    bio: "Night walk, then somewhere quiet.",
    verified: true,
    photos: 5,
    distanceLabel: "< 0.5 mi",
    activityLabel: "Online now",
    onlineNow: true,
    accent: "#39E879",
  },
  {
    id: "demo-jun",
    displayName: "Jun",
    age: 31,
    bio: "Still out. Low-key plans only.",
    distanceLabel: "1.2 mi",
    activityLabel: "Active 8 minutes ago",
    onlineNow: false,
    accent: "#F5F3EC",
  },
  {
    id: "demo-sable",
    displayName: "Sable",
    age: 29,
    bio: "One drink, then decide.",
    distanceLabel: "3 mi",
    activityLabel: "Online now",
    onlineNow: true,
    accent: "#39E879",
  },
  {
    id: "demo-rio",
    displayName: "Rio",
    age: 26,
    bio: "Looking for a late table.",
    distanceLabel: "2.4 mi",
    activityLabel: "Active 14 minutes ago",
    onlineNow: false,
    accent: "#F5F3EC",
  },
];

export function demoPortrait(name: string, accent: string) {
  const initial = name.slice(0, 1);
  return `data:image/svg+xml;utf8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
      <rect width="800" height="1000" fill="#171917"/>
      <circle cx="400" cy="380" r="170" fill="${accent}" opacity="0.35"/>
      <text x="400" y="420" text-anchor="middle" font-size="150" fill="#F5F3EC" font-family="sans-serif">${initial}</text>
    </svg>
  `)}`;
}
