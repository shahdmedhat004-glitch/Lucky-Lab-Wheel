import { describe, expect, it } from "vitest";
import {
  ELIGIBLE_PRIZES,
  WHEEL_WEDGES,
  finalRotation,
  pickWedgeForPrize,
  pickWedgeIndex,
  wedgeAtPointer,
} from "@/lib/wheel";

describe("wheel", () => {
  it("has exactly 10 wedges with each of the five labels twice", () => {
    expect(WHEEL_WEDGES).toHaveLength(10);
    for (const label of ["CBC free", "10% off", "15% off", "150 EGP off", "MetaCheck free"]) {
      expect(WHEEL_WEDGES.filter((wedge) => wedge === label)).toHaveLength(2);
    }
  });

  it("uses a separate four-prize winning configuration without MetaCheck", () => {
    expect([...ELIGIBLE_PRIZES].sort()).toEqual(
      ["10% off", "15% off", "150 EGP off", "CBC free"].sort(),
    );
  });

  it("gives each eligible prize exactly 25% and MetaCheck 0%", () => {
    const counts: Record<string, number> = {};
    for (let prizeChoice = 0; prizeChoice < 4; prizeChoice++) {
      for (let wedgeChoice = 0; wedgeChoice < 2; wedgeChoice++) {
        const sequence = [prizeChoice, wedgeChoice];
        const index = pickWedgeIndex(() => sequence.shift() ?? 0);
        const prize = WHEEL_WEDGES[index] ?? "";
        counts[prize] = (counts[prize] ?? 0) + 1;
      }
    }
    expect(counts["MetaCheck free"]).toBeUndefined();
    for (const prize of ELIGIBLE_PRIZES) expect(counts[prize]).toBe(2);
  });

  it("places every eligible server prize only on one of its two matching wedges", () => {
    for (const prize of ELIGIBLE_PRIZES) {
      for (const wedgeChoice of [0, 1]) {
        const index = pickWedgeForPrize(prize, () => wedgeChoice);
        expect(WHEEL_WEDGES[index]).toBe(prize);
        expect(wedgeAtPointer(finalRotation(0, index))).toBe(index);
      }
    }
  });

  it("lands the pointer on the actual selected wedge", () => {
    let rotation = 0;
    for (let index = 0; index < 10; index++) {
      rotation = finalRotation(rotation + 13, index);
      expect(wedgeAtPointer(rotation)).toBe(index);
    }
  });
});
