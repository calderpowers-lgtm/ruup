import { withBasePath } from "./base-path";
import type { Gender, ProfilePrompt, TonightVibe, TransIdentity } from "./types";

export interface DemoPerson {
  id: string;
  displayName: string;
  age: number;
  bio: string;
  gender: Gender;
  preferredGenders: Gender[];
  transgenderIdentity: TransIdentity;
  transFilterConsent: boolean;
  verified: boolean;
  photos: string[];
  prompts: ProfilePrompt[];
  reply: string;
  distanceLabel: string;
  minutesAgo: number;
  activityLabel: string;
  onlineNow: boolean;
  tonightVibe: TonightVibe;
  tonightNote: string;
  neighborhood: string;
}

function photo(file: string) {
  return withBasePath(`/demo-photos/${file}`);
}

const EXTRA_CANDIDS = new Set(["mira", "sable", "rio", "quinn", "noor", "ari", "lena", "jun"]);

function gallery(lead: string, nights: number[]) {
  const base = lead.replace(/-1\.jpg$/, "");
  if (EXTRA_CANDIDS.has(base)) {
    return [
      photo(lead),
      photo(`${base}-2.jpg`),
      photo(`${base}-3.jpg`),
      ...nights.slice(0, 2).map((slot) => photo(`night-${slot}.jpg`)),
    ];
  }
  return [photo(lead), ...nights.map((slot) => photo(`night-${slot}.jpg`))];
}

function activity(minutesAgo: number) {
  if (minutesAgo <= 0) return { activityLabel: "Online now", onlineNow: true, minutesAgo: 0 };
  return { activityLabel: `Active ${minutesAgo} minutes ago`, onlineNow: false, minutesAgo };
}

export const DEMO_PEOPLE: DemoPerson[] = [
  {
    id: "demo-mira",
    displayName: "Mira",
    age: 27,
    bio: "Night walk, then somewhere quiet with a good playlist.",
    gender: "woman",
    preferredGenders: ["man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("mira-1.jpg", [1, 3, 4, 8]),
    prompts: [
      { prompt: "Tonight's move", answer: "One drink, then a long walk if the conversation is easy." },
      { prompt: "Drink order", answer: "Something bitter with an orange peel." },
    ],
    reply: "Yes. I'm still out near the river if you want to meet.",
    distanceLabel: "0.3 mi",
    tonightVibe: "Night walk",
    tonightNote: "River path if the talk is easy.",
    neighborhood: "Lower East Side",
    ...activity(0),
  },
  {
    id: "demo-sable",
    displayName: "Sable",
    age: 29,
    bio: "One drink, then decide. I like rooms with low lights.",
    gender: "woman",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("sable-1.jpg", [2, 5, 9, 11]),
    prompts: [
      { prompt: "Best spot after midnight", answer: "The corner booth at a bar that still has seats." },
      { prompt: "Tonight's move", answer: "Dance for one song, then find somewhere we can talk." },
    ],
    reply: "I'm still nearby. Meet me where the music is quieter.",
    distanceLabel: "1.1 mi",
    tonightVibe: "Grab a drink",
    tonightNote: "Low lights, one more round.",
    neighborhood: "West Village",
    ...activity(0),
  },
  {
    id: "demo-lena",
    displayName: "Lena",
    age: 24,
    bio: "Came out for the city lights and stayed for the conversation.",
    gender: "woman",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("lena-1.jpg", [6, 7, 10, 12]),
    prompts: [
      { prompt: "Drink order", answer: "A spritz if the night is warm, tea if it isn't." },
      { prompt: "Best spot after midnight", answer: "Any rooftop that still has a view." },
    ],
    reply: "Still nearby. Tell me where you ended up.",
    distanceLabel: "0.8 mi",
    tonightVibe: "Still out",
    tonightNote: "City lights, then somewhere quieter.",
    neighborhood: "SoHo",
    ...activity(6),
  },
  {
    id: "demo-asha",
    displayName: "Asha",
    age: 31,
    bio: "Late set, then tacos. Easy company only.",
    gender: "woman",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("asha-1.jpg", [4, 8, 13, 2]),
    prompts: [
      { prompt: "Tonight's move", answer: "Catch the last set, then walk until the street gets quiet." },
    ],
    reply: "I'm still around. The late set just ended.",
    distanceLabel: "2.4 mi",
    tonightVibe: "Late food",
    tonightNote: "Tacos after the last set.",
    neighborhood: "East Village",
    ...activity(0),
  },
  {
    id: "demo-noor",
    displayName: "Noor",
    age: 26,
    bio: "Looking for a slow night and someone who laughs easily.",
    gender: "woman",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("noor-1.jpg", [3, 11, 1, 14]),
    prompts: [
      { prompt: "Drink order", answer: "Whatever the bartender is proud of tonight." },
      { prompt: "Tonight's move", answer: "A short walk, then dessert if the place is still open." },
    ],
    reply: "Yes. I'm a few blocks over if you want to meet.",
    distanceLabel: "1.6 mi",
    tonightVibe: "Night walk",
    tonightNote: "Slow night, easy laugh.",
    neighborhood: "Chelsea",
    ...activity(12),
  },
  {
    id: "demo-camille",
    displayName: "Camille",
    age: 33,
    bio: "Still dressed for the night. Open to a second stop.",
    gender: "woman",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("camille-1.jpg", [9, 5, 2, 7]),
    prompts: [
      { prompt: "Best spot after midnight", answer: "A tiny wine bar with two stools left." },
    ],
    reply: "I'm still out. One more stop sounds right.",
    distanceLabel: "3.2 mi",
    tonightVibe: "Still out",
    tonightNote: "Second stop if the room is good.",
    neighborhood: "Williamsburg",
    ...activity(0),
  },
  {
    id: "demo-jade",
    displayName: "Jade",
    age: 28,
    bio: "Good shoes, late plans, and no rush to call it.",
    gender: "woman",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "yes",
    transFilterConsent: true,
    verified: true,
    photos: gallery("jade-1.jpg", [8, 12, 4, 6]),
    prompts: [
      { prompt: "Tonight's move", answer: "Find the friendliest room and stay until the lights come up." },
      { prompt: "Drink order", answer: "A neat pour, nothing sweet." },
    ],
    reply: "Still nearby. I know a place that stays open.",
    distanceLabel: "0.6 mi",
    tonightVibe: "Grab a drink",
    tonightNote: "No rush to call it.",
    neighborhood: "Greenpoint",
    ...activity(4),
  },
  {
    id: "demo-jun",
    displayName: "Jun",
    age: 31,
    bio: "Still out. Low-key plans only.",
    gender: "man",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("jun-1.jpg", [1, 10, 3, 13]),
    prompts: [
      { prompt: "Tonight's move", answer: "A quiet table, then see where the night goes." },
      { prompt: "Drink order", answer: "A highball, easy on the ice." },
    ],
    reply: "Yes. Still nearby if you want to meet.",
    distanceLabel: "1.2 mi",
    tonightVibe: "Stay in",
    tonightNote: "Quiet table, then see.",
    neighborhood: "Brooklyn Heights",
    ...activity(8),
  },
  {
    id: "demo-rio",
    displayName: "Rio",
    age: 26,
    bio: "Looking for a late table and a better conversation.",
    gender: "man",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("rio-1.jpg", [4, 2, 11, 5]),
    prompts: [
      { prompt: "Best spot after midnight", answer: "The diner that never really closes." },
    ],
    reply: "I'm still out. Hungry if you are.",
    distanceLabel: "2.1 mi",
    tonightVibe: "Late food",
    tonightNote: "The late table is still open.",
    neighborhood: "Lower East Side",
    ...activity(14),
  },
  {
    id: "demo-mateo",
    displayName: "Mateo",
    age: 34,
    bio: "Came for one drink. Might stay if the room is good.",
    gender: "man",
    preferredGenders: ["woman", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("mateo-1.jpg", [9, 1, 6, 8]),
    prompts: [
      { prompt: "Drink order", answer: "An old fashioned, not too sweet." },
      { prompt: "Tonight's move", answer: "Stay for the music, leave before it gets messy." },
    ],
    reply: "Still nearby. I can meet you halfway.",
    distanceLabel: "4.0 mi",
    tonightVibe: "Grab a drink",
    tonightNote: "One drink, maybe stay.",
    neighborhood: "West Village",
    ...activity(0),
  },
  {
    id: "demo-ellis",
    displayName: "Ellis",
    age: 29,
    bio: "Night owl. Prefer a walk over a crowded room.",
    gender: "man",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("ellis-1.jpg", [3, 14, 7, 10]),
    prompts: [
      { prompt: "Best spot after midnight", answer: "The bridge when the traffic finally thins out." },
    ],
    reply: "I'm still nearby. A walk sounds better than another bar.",
    distanceLabel: "0.9 mi",
    tonightVibe: "Night walk",
    tonightNote: "A walk beats another crowded room.",
    neighborhood: "East Village",
    ...activity(0),
  },
  {
    id: "demo-omar",
    displayName: "Omar",
    age: 36,
    bio: "Out late with a camera and no strict plan.",
    gender: "man",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("omar-1.jpg", [5, 12, 2, 13]),
    prompts: [
      { prompt: "Tonight's move", answer: "Catch the last train of good light, then find food." },
      { prompt: "Drink order", answer: "Coffee if it's late, a beer if it isn't." },
    ],
    reply: "Still around. I can meet wherever is easiest.",
    distanceLabel: "5.5 mi",
    tonightVibe: "Late food",
    tonightNote: "Last light, then something to eat.",
    neighborhood: "Williamsburg",
    ...activity(9),
  },
  {
    id: "demo-theo",
    displayName: "Theo",
    age: 25,
    bio: "Just left a show. Still deciding on the next stop.",
    gender: "man",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("theo-1.jpg", [6, 7, 11, 1]),
    prompts: [
      { prompt: "Best spot after midnight", answer: "Wherever the encore crowd ends up." },
    ],
    reply: "The show just ended. I'm still nearby.",
    distanceLabel: "1.8 mi",
    tonightVibe: "Still out",
    tonightNote: "Show just ended.",
    neighborhood: "SoHo",
    ...activity(0),
  },
  {
    id: "demo-andre",
    displayName: "Andre",
    age: 32,
    bio: "City night, easy pace, good conversation.",
    gender: "man",
    preferredGenders: ["man", "nonbinary"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("andre-1.jpg", [8, 4, 14, 3]),
    prompts: [
      { prompt: "Drink order", answer: "A cold beer and something salty." },
      { prompt: "Tonight's move", answer: "One more block, then somewhere with seats." },
    ],
    reply: "Yes. I'm still out if you want to meet.",
    distanceLabel: "6.4 mi",
    tonightVibe: "Still out",
    tonightNote: "Easy pace, one more block.",
    neighborhood: "Chelsea",
    ...activity(18),
  },
  {
    id: "demo-quinn",
    displayName: "Quinn",
    age: 27,
    bio: "Soft lights, loud laugh, no interest in a rushed night.",
    gender: "nonbinary",
    preferredGenders: ["woman", "man", "nonbinary", "other"],
    transgenderIdentity: "no",
    transFilterConsent: true,
    verified: true,
    photos: gallery("quinn-1.jpg", [2, 9, 5, 12]),
    prompts: [
      { prompt: "Tonight's move", answer: "Find the kindest room and stay for one more song." },
    ],
    reply: "Still nearby. I'd rather talk somewhere quieter.",
    distanceLabel: "0.5 mi",
    tonightVibe: "Grab a drink",
    tonightNote: "Soft lights, one more song.",
    neighborhood: "Greenpoint",
    ...activity(0),
  },
  {
    id: "demo-remy",
    displayName: "Remy",
    age: 30,
    bio: "Dusk walk, then a bar with a window seat.",
    gender: "nonbinary",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "yes",
    transFilterConsent: true,
    verified: true,
    photos: gallery("remy-1.jpg", [3, 11, 8, 6]),
    prompts: [
      { prompt: "Best spot after midnight", answer: "The window seat, if nobody claimed it." },
      { prompt: "Drink order", answer: "Something cold with citrus." },
    ],
    reply: "I'm still out. Window seat if we can get one.",
    distanceLabel: "2.8 mi",
    tonightVibe: "Grab a drink",
    tonightNote: "Window seat if it is free.",
    neighborhood: "Brooklyn Heights",
    ...activity(7),
  },
  {
    id: "demo-sky",
    displayName: "Sky",
    age: 23,
    bio: "New to the neighborhood and still out on purpose.",
    gender: "nonbinary",
    preferredGenders: ["woman", "man", "nonbinary", "other"],
    transgenderIdentity: "yes",
    transFilterConsent: true,
    verified: true,
    photos: gallery("sky-1.jpg", [7, 1, 13, 4]),
    prompts: [
      { prompt: "Tonight's move", answer: "Show me the late spot you actually like." },
    ],
    reply: "Yes. I'm still nearby and happy to meet.",
    distanceLabel: "1.4 mi",
    tonightVibe: "Still out",
    tonightNote: "Still out on purpose.",
    neighborhood: "Williamsburg",
    ...activity(0),
  },
  {
    id: "demo-ari",
    displayName: "Ari",
    age: 35,
    bio: "Rooftop air, then wherever the night feels easy.",
    gender: "nonbinary",
    preferredGenders: ["woman", "man", "nonbinary"],
    transgenderIdentity: "yes",
    transFilterConsent: true,
    verified: true,
    photos: gallery("ari-1.jpg", [14, 10, 2, 9]),
    prompts: [
      { prompt: "Best spot after midnight", answer: "Anywhere with air and a place to lean." },
      { prompt: "Drink order", answer: "A simple highball." },
    ],
    reply: "Still nearby. Let's pick somewhere with air.",
    distanceLabel: "8.0 mi",
    tonightVibe: "Night walk",
    tonightNote: "Rooftop air, then somewhere easy.",
    neighborhood: "Brooklyn Heights",
    ...activity(11),
  },
];

export const STARTER_PHOTOS = [1, 2, 3, 4, 5].map((slot) => photo(`starter${slot}.jpg`));

export function demoPerson(id: string) {
  return DEMO_PEOPLE.find((person) => person.id === id);
}
