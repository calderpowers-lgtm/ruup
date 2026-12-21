import type { TonightVibe } from "./types";

function shortPlace(neighborhood: string) {
  if (neighborhood === "Lower East Side") return "LES";
  if (neighborhood === "East Village") return "the East Village";
  if (neighborhood === "West Village") return "the West Village";
  if (neighborhood === "Brooklyn Heights") return "Brooklyn Heights";
  return neighborhood || "nearby";
}

export function introStarters(vibe: TonightVibe | null | undefined, neighborhood?: string) {
  const place = neighborhood?.trim() || "nearby";
  const short = shortPlace(place);
  if (vibe === "Night walk") {
    return [`Still up for a walk around ${short}?`, "Where are you walking tonight?", `Meet for a walk near ${place}?`];
  }
  if (vibe === "Grab a drink") {
    return [`What spot are you thinking near ${place}?`, `One drink near ${short}?`, "Still room for one more round?"];
  }
  if (vibe === "Late food") {
    return [`Best late-night bite near ${place}?`, `Still hungry near ${short}?`, "Know a late kitchen that's still open?"];
  }
  if (vibe === "Still out") {
    return [`Still out near ${place}?`, `One more stop around ${short}?`, "Where did the night take you?"];
  }
  if (vibe === "Stay in") {
    return [`Low-key night near ${place}?`, "Staying in, or open to a quiet plan?", `Somewhere calm near ${short}?`];
  }
  return [`Still out near ${place}?`, "What does the rest of tonight look like?"];
}
