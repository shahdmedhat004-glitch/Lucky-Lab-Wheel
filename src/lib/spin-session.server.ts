import {
  getCookie,
  getRequestHeader,
  setCookie,
  setResponseHeader,
} from "@tanstack/react-start/server";
import { reserveAppsScriptSpin, saveAppsScriptPrize } from "./apps-script.server";
import {
  acquireSave,
  createClaim,
  discardPendingClaim,
  findDeviceClaim,
  mirrorClaim,
  updateClaim,
  type SpinClaim,
} from "./spin-claims.server";
import { signSpinPayload, verifySpinToken } from "./spin-token.server";
import { isEligiblePrize, pickWedgeForPrize, PRIZE_DESCRIPTIONS, WHEEL_WEDGES } from "./wheel";

const COOKIE_NAME = "lucky_lab_browser";

async function deviceIdentity(create = false) {
  setResponseHeader("Cache-Control", "private, no-store");
  if (getRequestHeader("sec-fetch-site") === "cross-site") {
    throw new Error("Please open the prize wheel directly to continue.");
  }
  let identity = getCookie(COOKIE_NAME);
  if (!identity || !/^[a-f0-9]{64}$/.test(identity)) {
    if (!create) return null;
    identity = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  }
  setCookie(COOKIE_NAME, identity, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function signingSecret() {
  const secret = process.env["SPIN_SIGNING_SECRET"];
  if (!secret) throw new Error("Prize selection is unavailable right now.");
  return secret;
}

async function claimResult(claim: SpinClaim) {
  if (
    !claim.prize ||
    !isEligiblePrize(claim.prize) ||
    claim.wedge_index === null ||
    !claim.provider_token ||
    WHEEL_WEDGES[claim.wedge_index] !== claim.prize
  ) {
    throw new Error("Your first spin is still being processed. Please check again.");
  }
  const payload = {
    id: claim.id,
    name: claim.name,
    phone: claim.phone,
    prize: claim.prize,
    providerToken: claim.provider_token,
    wedgeIndex: claim.wedge_index,
    expiresAt: Date.now() + 30 * 60 * 1000,
  };
  return {
    ok: true as const,
    ...payload,
    token: await signSpinPayload(payload, signingSecret()),
    description: PRIZE_DESCRIPTIONS[claim.prize],
    saved: !!claim.saved_at,
  };
}

export async function restoreBrowserSpin() {
  const hash = await deviceIdentity(true);
  const claim = hash ? await findDeviceClaim(hash) : null;
  if (!claim) return { state: "ready" as const };
  if (!claim.prize) return { state: "pending" as const };
  return { state: "result" as const, result: await claimResult(claim) };
}

export async function reserveFirstSpin(name: string, phone: string) {
  const hash = await deviceIdentity();
  if (!hash)
    return {
      ok: false as const,
      error: "Please enable cookies and reload this page before spinning.",
    };
  signingSecret();
  const existing = await findDeviceClaim(hash);
  if (existing?.prize) return { ...(await claimResult(existing)), restored: true };
  if (existing)
    return {
      ok: false as const,
      error: "Your first spin is still being processed. Please check again.",
    };
  const claim = await createClaim(name, phone, hash);
  if (!claim)
    return {
      ok: false as const,
      error: "This mobile number or browser has already been used. Only one spin is allowed.",
    };
  let reservation;
  try {
    reservation = await reserveAppsScriptSpin(name, phone);
  } catch (error) {
    await discardPendingClaim(claim.id, hash);
    throw error;
  }
  if (!reservation.ok) {
    await discardPendingClaim(claim.id, hash);
    return reservation;
  }
  const wedgeIndex = pickWedgeForPrize(reservation.prize, (limit) => {
    const values = crypto.getRandomValues(new Uint32Array(1));
    return (values[0] ?? 0) % limit;
  });
  const completed = await updateClaim(claim.id, hash, {
    prize: reservation.prize,
    provider_token: reservation.token,
    wedge_index: wedgeIndex,
  });
  return { ...(await claimResult(completed)), restored: false };
}

export async function saveBrowserPrize(token: string) {
  const hash = await deviceIdentity();
  const payload = await verifySpinToken(token, signingSecret());
  if (!hash || !payload)
    return {
      ok: false as const,
      error: "Please reload to restore your original prize, then try saving again.",
    };
  const claim = await findDeviceClaim(hash);
  if (
    !claim ||
    claim.id !== payload.id ||
    claim.provider_token !== payload.providerToken ||
    claim.prize !== payload.prize ||
    claim.wedge_index !== payload.wedgeIndex
  ) {
    return { ok: false as const, error: "This prize does not belong to this browser." };
  }
  if (claim.saved_at) return { ok: true as const, alreadySaved: true };
  if (!(await acquireSave(claim.id, hash)))
    return { ok: false as const, error: "Your prize is being saved. Please check again shortly." };
  try {
    const result = await saveAppsScriptPrize(payload.providerToken);
    if (!result.ok) return result;
    await mirrorClaim(claim);
    await updateClaim(claim.id, hash, { saved_at: new Date().toISOString() });
    return { ok: true as const, alreadySaved: result.message === "Prize already saved." };
  } finally {
    await updateClaim(claim.id, hash, { saving_until: null });
  }
}
