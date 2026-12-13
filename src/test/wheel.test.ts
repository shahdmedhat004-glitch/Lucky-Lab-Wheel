import { describe, expect, it } from "vitest";
import { ELIGIBLE_PRIZES, WHEEL_WEDGES, finalRotation, pickWedgeIndex, wedgeAtPointer } from "@/lib/wheel";

describe("wheel", () => {
  it("has exactly 10 wedges", () => expect(WHEEL_WEDGES.length).toBe(10));
  it("only four eligible prizes, never MetaCheck", () =>
    expect(ELIGIBLE_PRIZES.sort()).toEqual(["10% off", "15% off", "150 EGP off", "CBC free"].sort()));
  it("each prize type 25%, MetaCheck 0%", () => {
    const counts: Record<string, number> = {};
    for (let a = 0; a < 4; a++)
      for (let b = 0; b < 2; b++) {
        const seq = [a, b];
        const i = pickWedgeIndex(() => seq.shift() ?? 0);
        const p = WHEEL_WEDGES[i] ?? "";
        counts[p] = (counts[p] ?? 0) + 1;
      }
    expect(counts["MetaCheck free"]).toBeUndefined();
    for (const p of ELIGIBLE_PRIZES) expect(counts[p]).toBe(2);
  });
  it("pointer lands on the selected wedge", () => {
    let rot = 0;
    for (let i = 0; i < 10; i++) {
      rot = finalRotation(rot + 13, i);
      expect(wedgeAtPointer(rot)).toBe(i);
    }
  });
});
