import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ELIGIBLE_PRIZES, PRIZE_DESCRIPTIONS, WHEEL_WEDGES, pickWedgeIndex } from "./wheel";

export const spinWheel = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ name: z.string().trim().min(1).max(100), phone: z.string().trim().min(5).max(30) }).parse(d),
  )
  .handler(async ({ data }) => {
    const rand = (n: number) => {
      const b = new Uint32Array(1);
      crypto.getRandomValues(b);
      return (b[0] ?? 0) % n;
    };
    const wedgeIndex = pickWedgeIndex(rand);
    const prize = WHEEL_WEDGES[wedgeIndex];
    if (!prize || !ELIGIBLE_PRIZES.includes(prize)) throw new Error("Invalid prize");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("spins")
      .insert({ name: data.name, phone: data.phone, prize, wedge_index: wedgeIndex });
    if (error) {
      console.error(error);
      throw new Error("Could not save your spin. Please try again.");
    }
    return { wedgeIndex, prize, description: PRIZE_DESCRIPTIONS[prize] ?? "" };
  });

export const exportSpinsCsv = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    if (data.password !== process.env["ADMIN_EXPORT_PASSWORD"]) return { ok: false as const, csv: "" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("spins")
      .select("created_at,name,phone,prize,wedge_index")
      .order("created_at", { ascending: false })
      .limit(10000);
    if (error) throw new Error("Export failed");
    const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [["Date", "Name", "Phone", "Prize", "Description", "Wedge"].map(esc).join(",")];
    for (const r of rows ?? [])
      lines.push(
        [r.created_at, r.name, r.phone, r.prize, PRIZE_DESCRIPTIONS[r.prize] ?? "", r.wedge_index + 1].map(esc).join(","),
      );
    return { ok: true as const, csv: lines.join("\n") };
  });
