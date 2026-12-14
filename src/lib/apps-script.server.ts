import { z } from "zod";
import { ELIGIBLE_PRIZES, type EligiblePrize } from "./wheel";

const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzajiNFOA79_DKAY4kYf9pYakuVFMuYhGMv4NFHEH4W9Hdb4j71kNVS-8RMfBq3zridww/exec";

const failureSchema = z.object({
  ok: z.literal(false),
  error: z.string().trim().min(1).max(300),
});

const reserveSuccessSchema = z.object({
  ok: z.literal(true),
  prize: z.enum(ELIGIBLE_PRIZES),
  token: z.uuid(),
});

const saveSuccessSchema = z.object({
  ok: z.literal(true),
  message: z.string().trim().max(300).optional(),
});

export type ReserveSpinResult =
  { ok: true; prize: EligiblePrize; token: string } | { ok: false; error: string };

export type SavePrizeResult =
  | z.infer<typeof saveSuccessSchema>
  | { ok: false; error: string };

async function postToAppsScript(payload: Record<string, string>): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("The prize service could not be reached. Please try again.");
  }

  if (!response.ok) {
    const body = await response.text();
    console.error(`Apps Script request failed [${response.status}]: ${body.slice(0, 500)}`);
    throw new Error("The prize service is unavailable. Please try again.");
  }

  try {
    return await response.json();
  } catch {
    console.error("Apps Script returned a non-JSON response");
    throw new Error("The prize service returned an invalid response. Please try again.");
  }
}

export async function reserveAppsScriptSpin(
  name: string,
  phone: string,
): Promise<ReserveSpinResult> {
  const body = await postToAppsScript({ action: "reserveSpin", name, phone });
  const failure = failureSchema.safeParse(body);
  if (failure.success) return failure.data;

  const success = reserveSuccessSchema.safeParse(body);
  if (!success.success) {
    console.error("Apps Script reserveSpin returned an invalid success response");
    throw new Error("The prize service returned an invalid response. Please try again.");
  }
  return success.data;
}

export async function saveAppsScriptPrize(token: string): Promise<SavePrizeResult> {
  const body = await postToAppsScript({ action: "savePrize", token });
  const failure = failureSchema.safeParse(body);
  if (failure.success) return failure.data;

  const success = saveSuccessSchema.safeParse(body);
  if (!success.success) {
    console.error("Apps Script savePrize returned an invalid success response");
    throw new Error("The prize service returned an invalid response. Please try again.");
  }
  return success.data;
}
