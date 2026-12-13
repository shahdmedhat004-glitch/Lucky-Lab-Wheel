// ===== WHEEL CONFIGURATION (single source of truth) =====
// Every wedge on the wheel, in clockwise order starting at the top.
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

// Display-only wedges: shown on the wheel, never awarded.
export const DISPLAY_ONLY: readonly string[] = ["MetaCheck free"];

export const PRIZE_DESCRIPTIONS: Record<string, string> = {
  "CBC free": "Enjoy a free CBC (Complete Blood Count) test.",
  "10% off": "Enjoy 10% off your laboratory tests.",
  "15% off": "Enjoy 15% off your laboratory tests.",
  "150 EGP off": "Enjoy 150 EGP off your laboratory tests.",
};

export const WEDGE_COLORS = ["#c8102e", "#111111", "#d4a017", "#1d4e89", "#3a3a3a"];
// ===== END CONFIGURATION =====

export type WedgeLabel = (typeof WHEEL_WEDGES)[number];
export const WEDGE_ANGLE = 360 / WHEEL_WEDGES.length;

/** Eligible prize types (unique, display-only removed). */
export const ELIGIBLE_PRIZES: string[] = [...new Set<string>(WHEEL_WEDGES)].filter(
  (p) => !DISPLAY_ONLY.includes(p),
);

/** rand: function returning an integer in [0, n). Picks a prize type equally, then one of its wedges. */
export function pickWedgeIndex(rand: (n: number) => number): number {
  const prize = ELIGIBLE_PRIZES[rand(ELIGIBLE_PRIZES.length)];
  const indices = WHEEL_WEDGES.flatMap((w, i) => (w === prize ? [i] : []));
  const idx = indices[rand(indices.length)];
  if (idx === undefined) throw new Error("No wedge for prize");
  return idx;
}

/** Final clockwise rotation (deg) so the top pointer sits on the centre of wedge `index`. */
export function finalRotation(current: number, index: number, extraTurns = 6): number {
  const center = index * WEDGE_ANGLE + WEDGE_ANGLE / 2;
  const target = (360 - center) % 360;
  const now = ((current % 360) + 360) % 360;
  return current + extraTurns * 360 + ((target - now + 360) % 360);
}

/** Which wedge sits under the top pointer for a given rotation. */
export function wedgeAtPointer(rotation: number): number {
  const r = ((rotation % 360) + 360) % 360;
  return Math.floor(((360 - r) % 360) / WEDGE_ANGLE);
}
