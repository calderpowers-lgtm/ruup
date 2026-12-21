export interface LateSpot {
  name: string;
  kind: string;
}

const SPOTS: Record<string, LateSpot[]> = {
  "Lower East Side": [
    { name: "Attaboy", kind: "Cocktail bar" },
    { name: "Katz's", kind: "Late diner" },
    { name: "Mr. Purple", kind: "Rooftop lounge" },
  ],
  "West Village": [
    { name: "Employees Only", kind: "Cocktail bar" },
    { name: "Corner Bistro", kind: "Late diner" },
    { name: "Dante", kind: "Late lounge" },
  ],
  Williamsburg: [
    { name: "Maison Premiere", kind: "Cocktail bar" },
    { name: "Diner", kind: "Late diner" },
    { name: "Westlight", kind: "Rooftop lounge" },
  ],
  SoHo: [
    { name: "Pegu Club", kind: "Cocktail bar" },
    { name: "Balthazar", kind: "Late brasserie" },
    { name: "The Blond", kind: "Rooftop lounge" },
  ],
  "East Village": [
    { name: "Death & Co", kind: "Cocktail bar" },
    { name: "Veselka", kind: "Late diner" },
    { name: "Book Club", kind: "Late lounge" },
  ],
  Greenpoint: [
    { name: "Ramona", kind: "Cocktail bar" },
    { name: "Peter Pan Donut", kind: "Late dessert" },
    { name: "The Diamond", kind: "Late bar" },
  ],
  Chelsea: [
    { name: "Bathtub Gin", kind: "Cocktail bar" },
    { name: "Cookshop", kind: "Late kitchen" },
    { name: "The Fleur Room", kind: "Rooftop lounge" },
  ],
  "Brooklyn Heights": [
    { name: "Henry Public", kind: "Cocktail bar" },
    { name: "Colonel's", kind: "Late kitchen" },
    { name: "Harriet's", kind: "Rooftop lounge" },
  ],
};

const FALLBACK: LateSpot[] = [
  { name: "The late cocktail bar", kind: "Cocktail bar" },
  { name: "The diner that stays open", kind: "Late diner" },
  { name: "A rooftop with seats", kind: "Rooftop lounge" },
];

export function spotsForNeighborhood(neighborhood?: string) {
  const key = neighborhood?.trim() || "";
  return SPOTS[key] ?? FALLBACK;
}

export const SPOT_TIMES = ["Now", "In 30 min", "Midnight"] as const;
export type SpotTime = (typeof SPOT_TIMES)[number];
