import { describe, expect, it } from "vitest";
import { isValidEgyptianPhone, isValidPlayerName } from "@/lib/validation";

describe("player validation", () => {
  it.each(["01012345678", "01112345678", "01212345678", "01512345678"])(
    "accepts the valid Egyptian number %s",
    (phone) => expect(isValidEgyptianPhone(phone)).toBe(true),
  );

  it.each([
    "01312345678",
    "01412345678",
    "0101234567",
    "010123456789",
    "0101234567a",
    "+201012345678",
    "",
  ])("rejects the invalid Egyptian number %s", (phone) =>
    expect(isValidEgyptianPhone(phone)).toBe(false),
  );

  it("requires a non-empty name no longer than 100 characters", () => {
    expect(isValidPlayerName("  ")).toBe(false);
    expect(isValidPlayerName("Shahd")).toBe(true);
    expect(isValidPlayerName("a".repeat(101))).toBe(false);
  });
});
