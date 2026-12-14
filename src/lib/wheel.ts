// ===== WHEEL CONFIGURATION (single source of truth) =====
// Every visual wedge, clockwise from the top. Keep all display labels in this one array.
export const WHEEL_WEDGES = [
  "CBC free",
  "10% off",
  "15% off",
  "150 EGP off",
  "MetaCheck free",
  "CBC free",
  "10% off",
  "15% off",
  "150 EGP off",
  "MetaCheck free",
] as const;

// Winning logic is deliberately separate from the visual display array.
export const ELIGIBLE_PRIZES = ["CBC free", "10% off", "15% off", "150 EGP off"] as const;

export const PRIZE_DESCRIPTIONS: Record<EligiblePrize, string> = {
  "CBC free": "Enjoy a free CBC (Complete Blood Count) test.",
  "10% off": "Enjoy 10% off your laboratory tests.",
  "15% off": "Enjoy 15% off your laboratory tests.",
  "150 EGP off": "Enjoy 150 EGP off your laboratory tests.",
};

export const WEDGE_COLORS = [
  "var(--color-brand-navy)",
  "var(--color-brand-blue)",
  "var(--color-brand-light-blue)",
  "var(--color-brand-blue)",
  "var(--color-brand-gray)",
] as const;

export const WEDGE_TEXT_COLORS = [
  "var(--color-brand-off-white)",
  "var(--color-brand-off-white)",
  "var(--color-brand-navy)",
  "var(--color-brand-off-white)",
  "var(--color-brand-off-white)",
] as const;
// ===== END CONFIGURATION =====

export type WedgeLabel = (typeof WHEEL_WEDGES)[number];
export type EligiblePrize = (typeof ELIGIBLE_PRIZES)[number];
export const WEDGE_ANGLE = 360 / WHEEL_WEDGES.length;

export function isEligiblePrize(value: string): value is EligiblePrize {
  return (ELIGIBLE_PRIZES as readonly string[]).includes(value);
}

/** Picks one of the two visual wedges for a server-selected eligible prize. */
export function pickWedgeForPrize(prize: EligiblePrize, rand: (n: number) => number): number {
  const indices = WHEEL_WEDGES.flatMap((wedge, index) => (wedge === prize ? [index] : []));
  const index = indices[rand(indices.length)];
  if (index === undefined) throw new Error("No wedge for prize");
  return index;
}

/** Picks one of four prize types equally, then one of its two visual wedges. */
export function pickWedgeIndex(rand: (n: number) => number): number {
  const prize = ELIGIBLE_PRIZES[rand(ELIGIBLE_PRIZES.length)];
  if (!prize) throw new Error("No eligible prize");
  return pickWedgeForPrize(prize, rand);
}

/** Final clockwise rotation so the top pointer sits on the selected wedge's centre. */
export function finalRotation(current: number, index: number, extraTurns = 6): number {
  const center = index * WEDGE_ANGLE + WEDGE_ANGLE / 2;
  const target = (360 - center) % 360;
  const now = ((current % 360) + 360) % 360;
  return current + extraTurns * 360 + ((target - now + 360) % 360);
}

export function wedgeAtPointer(rotation: number): number {
  const normalized = ((rotation % 360) + 360) % 360;
  return Math.floor(((360 - normalized) % 360) / WEDGE_ANGLE);
}
