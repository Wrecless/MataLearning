export const challengeGames = {
  "binary-builder": { title: "Binary Builder (Arcade)", id: "binary" },
  "hexadecimal-hacker": { title: "Hexadecimal Hacker", id: "hex" },
  "build-a-network": { title: "Build a Network", id: "network-builder" },
  "logic-circuit-builder": {
    title: "Logic Circuit Builder",
    id: "circuit-builder",
  },
  "subnet-challenge": { title: "Subnet Challenge", id: "subnets" },
  "cpu-cycle": { title: "CPU Fetch–Decode–Execute", id: "cpu-cycle" },
} as const;

export const challengePresets = {
  starter: "Starter",
  stretch: "Stretch",
} as const;

export type ChallengePreset = keyof typeof challengePresets;

export function isChallengePreset(value: unknown): value is ChallengePreset {
  return value === "starter" || value === "stretch";
}

export function supportsTeacherChallenges(slug: string) {
  return Object.hasOwn(challengeGames, slug);
}

export function challengePath(slug: string, preset: string) {
  if (!supportsTeacherChallenges(slug) || !isChallengePreset(preset))
    return null;
  return `/games/${slug}?challenge=${preset}`;
}

export function readChallengePreset(
  slug: string,
  params: Pick<URLSearchParams, "getAll">,
): ChallengePreset | undefined {
  if (!supportsTeacherChallenges(slug)) return;
  const [preset, ...duplicates] = params.getAll("challenge");
  if (duplicates.length === 0 && isChallengePreset(preset)) return preset;
}
