import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { reserveFirstSpin, restoreBrowserSpin, saveBrowserPrize } from "@/lib/spin-session.server";
import * as store from "@/lib/spin-claims.server";
import * as provider from "@/lib/apps-script.server";
import type { SpinClaim } from "@/lib/spin-claims.server";
import { WHEEL_WEDGES } from "@/lib/wheel";

const browser = vi.hoisted(() => ({
  cookie: "a".repeat(64),
  crossSite: false,
  setCookie: vi.fn(),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: () => browser.cookie,
  setCookie: browser.setCookie,
  setResponseHeader: vi.fn(),
  getRequestHeader: () => (browser.crossSite ? "cross-site" : "same-origin"),
}));
vi.mock("@/lib/spin-claims.server", () => ({
  findDeviceClaim: vi.fn(),
  createClaim: vi.fn(),
  updateClaim: vi.fn(),
  discardPendingClaim: vi.fn(),
  acquireSave: vi.fn(),
  mirrorClaim: vi.fn(),
}));
vi.mock("@/lib/apps-script.server", () => ({
  reserveAppsScriptSpin: vi.fn(),
  saveAppsScriptPrize: vi.fn(),
}));
let claim: SpinClaim | null;
const base: SpinClaim = {
  id: "e0e3cd14-4ff3-4f7a-8641-cc4e5cb82bb3",
  phone: "01012345678",
  name: "Test Player",
  device_hash: null,
  prize: null,
  wedge_index: null,
  provider_token: null,
  saved_at: null,
  saving_until: null,
  created_at: new Date().toISOString(),
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SPIN_SIGNING_SECRET", "test-only-secret-for-session-signing");
  browser.cookie = "a".repeat(64);
  browser.crossSite = false;
  claim = null;
  vi.mocked(store.findDeviceClaim).mockImplementation(async (hash) =>
    claim?.device_hash === hash ? claim : null,
  );
  vi.mocked(store.createClaim).mockImplementation(async (name, phone, hash) => {
    if (claim && (claim.phone === phone || claim.device_hash === hash)) return null;
    claim = { ...base, name, phone, device_hash: hash };
    return claim;
  });
  vi.mocked(store.updateClaim).mockImplementation(async (_id, _hash, fields) => {
    if (!claim) throw new Error("Missing test claim");
    claim = { ...claim, ...fields };
    return claim;
  });
  vi.mocked(store.discardPendingClaim).mockImplementation(async () => {
    claim = null;
  });
  vi.mocked(store.acquireSave).mockResolvedValue(true);
  vi.mocked(provider.reserveAppsScriptSpin).mockResolvedValue({
    ok: true,
    prize: "150 EGP off",
    token: "c5fb6ba9-881e-4a7c-8a1a-40bebef58e98",
  });
  vi.mocked(provider.saveAppsScriptPrize).mockResolvedValue({
    ok: true,
    message: "Prize saved successfully.",
  });
});
afterEach(() => vi.unstubAllEnvs());

async function spin() {
  return reserveFirstSpin(base.name, base.phone);
}

describe("first spin persistence and ownership", () => {
  it("refuses browser requests initiated by another website", async () => {
    browser.crossSite = true;
    await expect(spin()).rejects.toThrow("open the prize wheel directly");
    expect(store.createClaim).not.toHaveBeenCalled();
  });
  it("creates an opaque secure HttpOnly browser cookie, not participant data", async () => {
    browser.cookie = "";
    await expect(restoreBrowserSpin()).resolves.toEqual({ state: "ready" });
    expect(browser.setCookie).toHaveBeenCalledWith(
      "lucky_lab_browser",
      expect.stringMatching(/^[a-f0-9]{64}$/),
      expect.objectContaining({ httpOnly: true, secure: true, sameSite: "none", maxAge: 31536000 }),
    );
  });
  it("refuses spinning without a browser cookie", async () => {
    browser.cookie = "";
    expect((await spin()).ok).toBe(false);
    expect(provider.reserveAppsScriptSpin).not.toHaveBeenCalled();
  });
  it("persists the first prize before save and restores phone and matching wedge on refresh", async () => {
    const first = await spin();
    expect(first.ok).toBe(true);
    const restored = await restoreBrowserSpin();
    expect(restored.state).toBe("result");
    if (restored.state !== "result") throw new Error("Missing result");
    expect(restored.result.phone).toBe(base.phone);
    expect(restored.result.prize).toBe("150 EGP off");
    expect(WHEEL_WEDGES[restored.result.wedgeIndex]).toBe(restored.result.prize);
    expect(restored.result.saved).toBe(false);
    expect(store.mirrorClaim).not.toHaveBeenCalled();
    expect(provider.saveAppsScriptPrize).not.toHaveBeenCalled();
  });
  it("returns the same first result instead of spinning with a different number in the same browser", async () => {
    const first = await spin();
    const next = await reserveFirstSpin("Another Person", "01112345678");
    expect(next.ok).toBe(true);
    if (!first.ok || !next.ok) throw new Error("Missing result");
    expect(next.id).toBe(first.id);
    expect(next.phone).toBe(first.phone);
    expect(next.restored).toBe(true);
    expect(provider.reserveAppsScriptSpin).toHaveBeenCalledTimes(1);
  });
  it("rejects an already-used number from a different browser before calling Apps Script", async () => {
    await spin();
    browser.cookie = "b".repeat(64);
    expect((await spin()).ok).toBe(false);
    expect(provider.reserveAppsScriptSpin).toHaveBeenCalledTimes(1);
    await expect(restoreBrowserSpin()).resolves.toEqual({ state: "ready" });
  });
  it("blocks a second request while the first reservation is pending", async () => {
    vi.mocked(provider.reserveAppsScriptSpin).mockImplementation(async () => {
      expect((await spin()).ok).toBe(false);
      await expect(restoreBrowserSpin()).resolves.toEqual({ state: "pending" });
      return { ok: true, prize: "150 EGP off", token: "c5fb6ba9-881e-4a7c-8a1a-40bebef58e98" };
    });
    expect((await spin()).ok).toBe(true);
    expect(provider.reserveAppsScriptSpin).toHaveBeenCalledTimes(1);
  });
  it("allows retry after a rejected reservation without awarding a prize", async () => {
    vi.mocked(provider.reserveAppsScriptSpin).mockResolvedValueOnce({
      ok: false,
      error: "Please try again.",
    });
    expect((await spin()).ok).toBe(false);
    await expect(restoreBrowserSpin()).resolves.toEqual({ state: "ready" });
    expect((await spin()).ok).toBe(true);
  });
  it("saves once and restores the confirmation after refresh", async () => {
    const first = await spin();
    if (!first.ok) throw new Error("Missing result");
    expect((await saveBrowserPrize(first.token)).ok).toBe(true);
    expect((await saveBrowserPrize(first.token)).ok).toBe(true);
    expect(provider.saveAppsScriptPrize).toHaveBeenCalledTimes(1);
    const restored = await restoreBrowserSpin();
    if (restored.state !== "result") throw new Error("Missing result");
    expect(restored.result.saved).toBe(true);
  });
  it("rejects a copied valid prize token from another browser", async () => {
    const first = await spin();
    if (!first.ok) throw new Error("Missing result");
    browser.cookie = "b".repeat(64);
    expect((await saveBrowserPrize(first.token)).ok).toBe(false);
    expect(provider.saveAppsScriptPrize).not.toHaveBeenCalled();
  });
  it("does not send a second save request while a database save lease is held", async () => {
    const first = await spin();
    if (!first.ok) throw new Error("Missing result");
    vi.mocked(store.acquireSave).mockResolvedValue(false);
    expect((await saveBrowserPrize(first.token)).ok).toBe(false);
    expect(provider.saveAppsScriptPrize).not.toHaveBeenCalled();
  });
  it("releases a failed save for retry without losing the original result", async () => {
    const first = await spin();
    if (!first.ok) throw new Error("Missing result");
    vi.mocked(provider.saveAppsScriptPrize).mockResolvedValueOnce({
      ok: false,
      error: "Temporary failure",
    });
    expect((await saveBrowserPrize(first.token)).ok).toBe(false);
    expect(store.updateClaim).toHaveBeenLastCalledWith(first.id, expect.any(String), {
      saving_until: null,
    });
    expect((await saveBrowserPrize(first.token)).ok).toBe(true);
  });
});
