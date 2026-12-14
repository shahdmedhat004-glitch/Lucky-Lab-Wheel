import { afterEach, describe, expect, it, vi } from "vitest";
import { reserveAppsScriptSpin, saveAppsScriptPrize } from "@/lib/apps-script.server";

const token = "c5fb6ba9-881e-4a7c-8a1a-40bebef58e98";

function mockJsonResponse(body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Apps Script integration", () => {
  it("reserves with the player details and uses the returned eligible prize", async () => {
    const fetchMock = mockJsonResponse({ ok: true, prize: "150 EGP off", token });

    await expect(reserveAppsScriptSpin("QA Player", "01012345678")).resolves.toEqual({
      ok: true,
      prize: "150 EGP off",
      token,
    });
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(request?.body))).toEqual({
      action: "reserveSpin",
      name: "QA Player",
      phone: "01012345678",
    });
  });

  it("returns a server rejection without treating it as a prize", async () => {
    mockJsonResponse({ ok: false, error: "This mobile number has already been used." });
    await expect(reserveAppsScriptSpin("QA Player", "01012345678")).resolves.toEqual({
      ok: false,
      error: "This mobile number has already been used.",
    });
  });

  it("refuses a malformed reservation that tries to award MetaCheck", async () => {
    mockJsonResponse({ ok: true, prize: "MetaCheck free", token });
    await expect(reserveAppsScriptSpin("QA Player", "01012345678")).rejects.toThrow(
      "invalid response",
    );
  });

  it("sends the reservation token when saving and accepts an already-saved reply", async () => {
    const fetchMock = mockJsonResponse({ ok: true, message: "Prize already saved." });
    await expect(saveAppsScriptPrize(token)).resolves.toEqual({
      ok: true,
      message: "Prize already saved.",
    });
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(request?.body))).toEqual({ action: "savePrize", token });
  });

  it("returns a save failure so the player can retry", async () => {
    mockJsonResponse({ ok: false, error: "Invalid or expired reservation." });
    await expect(saveAppsScriptPrize(token)).resolves.toEqual({
      ok: false,
      error: "Invalid or expired reservation.",
    });
  });
});
