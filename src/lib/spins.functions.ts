import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { reserveFirstSpin, restoreBrowserSpin, saveBrowserPrize } from "./spin-session.server";
import { callerIsStaff, readEntriesPage } from "./entries.server";
import { playerSchema } from "./validation";

const pageSchema = z.object({ page: z.number().int().min(0).max(100000).default(0) });

export const getSpinState = createServerFn({ method: "POST" }).handler(async () =>
  restoreBrowserSpin(),
);

export const spinWheel = createServerFn({ method: "POST" })
  .inputValidator((input) => playerSchema.parse(input))
  .handler(async ({ data }) => reserveFirstSpin(data.name, data.phone));

export const savePrize = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ token: z.string().min(20).max(4096) }).parse(input))
  .handler(async ({ data }) => saveBrowserPrize(data.token));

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
