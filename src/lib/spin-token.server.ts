import { z } from "zod";
import { ELIGIBLE_PRIZES } from "./wheel";

const spinPayloadSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(100),
  phone: z.string().regex(/^01[0125][0-9]{8}$/),
  prize: z.enum(ELIGIBLE_PRIZES),
  providerToken: z.uuid(),
  wedgeIndex: z.number().int().min(0).max(9),
  expiresAt: z.number().int().positive(),
});

export type SpinPayload = z.infer<typeof spinPayloadSchema>;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function signingKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signSpinPayload(payload: SpinPayload, secret: string): Promise<string> {
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret),
    new TextEncoder().encode(encodedPayload),
  );
  return `${encodedPayload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySpinToken(token: string, secret: string): Promise<SpinPayload | null> {
  try {
    const parts = token.split(".");
    const encodedPayload = parts[0];
    const encodedSignature = parts[1];
    if (!encodedPayload || !encodedSignature || parts.length !== 2) return null;

    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      fromBase64Url(encodedSignature) as BufferSource,
      new TextEncoder().encode(encodedPayload),
    );
    if (!valid) return null;

    const json = new TextDecoder().decode(fromBase64Url(encodedPayload));
    const payload = spinPayloadSchema.safeParse(JSON.parse(json));
    if (!payload.success || payload.data.expiresAt <= Date.now()) return null;
    return payload.data;
  } catch {
    return null;
  }
}
