import { describe, expect, it } from "vitest";
import { signSpinPayload, verifySpinToken, type SpinPayload } from "@/lib/spin-token.server";

const payload: SpinPayload = {
  id: "e0e3cd14-4ff3-4f7a-8641-cc4e5cb82bb3",
  name: "QA Player",
  phone: "01012345678",
  prize: "150 EGP off",
  providerToken: "c5fb6ba9-881e-4a7c-8a1a-40bebef58e98",
  wedgeIndex: 3,
  expiresAt: Date.now() + 60_000,
};

describe("signed spin results", () => {
  it("verifies the original prize payload", async () => {
    const token = await signSpinPayload(payload, "test-only-signing-key");
    await expect(verifySpinToken(token, "test-only-signing-key")).resolves.toEqual(payload);
  });

  it("rejects a changed prize or an invalid signature", async () => {
    const token = await signSpinPayload(payload, "test-only-signing-key");
    await expect(
      verifySpinToken(`${token.slice(0, -2)}xx`, "test-only-signing-key"),
    ).resolves.toBeNull();
    await expect(verifySpinToken(token, "different-test-key")).resolves.toBeNull();
  });

  it("rejects expired spins", async () => {
    const expired = { ...payload, expiresAt: Date.now() - 1 };
    const token = await signSpinPayload(expired, "test-only-signing-key");
    await expect(verifySpinToken(token, "test-only-signing-key")).resolves.toBeNull();
  });
});
