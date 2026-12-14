import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { reserveAppsScriptSpin, saveAppsScriptPrize } from "./apps-script.server";
import { callerIsStaff, readEntriesPage } from "./entries.server";
import { playerSchema } from "./validation";
import { PRIZE_DESCRIPTIONS, WHEEL_WEDGES, pickWedgeForPrize } from "./wheel";

const pageSchema = z.object({ page: z.number().int().min(0).max(100000).default(0) });

export const spinWheel = createServerFn({ method: "POST" })
  .inputValidator((input) => playerSchema.parse(input))
  .handler(async ({ data }) => {
    const reservation = await reserveAppsScriptSpin(data.name, data.phone);
    if (!reservation.ok) return reservation;

    const random = (limit: number) => {
      const values = new Uint32Array(1);
      crypto.getRandomValues(values);
      return (values[0] ?? 0) % limit;
    };
    const wedgeIndex = pickWedgeForPrize(reservation.prize, random);
    const secret = process.env["SPIN_SIGNING_SECRET"];
    if (!secret) throw new Error("Prize selection is unavailable right now.");
    const payload = {
      id: crypto.randomUUID(),
      name: data.name,
      phone: data.phone,
      prize: reservation.prize,
      providerToken: reservation.token,
      wedgeIndex,
      expiresAt: Date.now() + 30 * 60 * 1000,
    };
    const { signSpinPayload } = await import("./spin-token.server");
    const token = await signSpinPayload(payload, secret);

    return {
      ok: true as const,
      ...payload,
      token,
      description: PRIZE_DESCRIPTIONS[reservation.prize],
    };
  });

export const savePrize = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ token: z.string().min(20).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    const secret = process.env["SPIN_SIGNING_SECRET"];
    if (!secret) throw new Error("Saving is unavailable right now.");
    const { verifySpinToken } = await import("./spin-token.server");
    const payload = await verifySpinToken(data.token, secret);
    if (!payload || WHEEL_WEDGES[payload.wedgeIndex] !== payload.prize) {
      throw new Error("This spin is invalid or has expired. Please spin again.");
    }

    const providerResult = await saveAppsScriptPrize(payload.providerToken);
    if (!providerResult.ok) return providerResult;

    // Mirror confirmed saves so the existing staff dashboard and CSV keep working.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("entries").insert({
      id: payload.id,
      name: payload.name,
      phone: payload.phone,
      prize: payload.prize,
    });

    const alreadySaved = providerResult.message === "Prize already saved.";
    if (error?.code === "23505") return { ok: true as const, alreadySaved: true };
    if (error) {
      console.error("Could not mirror confirmed entry", error.message);
      throw new Error("Could not save your prize. Please try again.");
    }
    return { ok: true as const, alreadySaved };
  });

export const getAdminEntries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => pageSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (!(await callerIsStaff(context.supabase, context.userId))) {
      return { ok: false as const, reason: "forbidden" as const };
    }
    const result = await readEntriesPage(context.supabase, data.page);
    return { ok: true as const, ...result };
  });

export const exportEntriesPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        password: z.string().min(1).max(200),
        page: z.number().int().min(0).max(100000).default(0),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    if (!(await callerIsStaff(context.supabase, context.userId))) {
      return { ok: false as const, reason: "forbidden" as const };
    }
    if (data.password !== process.env["ADMIN_EXPORT_PASSWORD"]) {
      return { ok: false as const, reason: "password" as const };
    }
    const result = await readEntriesPage(context.supabase, data.page);
    return { ok: true as const, ...result };
  });
