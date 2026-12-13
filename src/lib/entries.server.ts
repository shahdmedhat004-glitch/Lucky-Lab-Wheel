import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const ENTRY_PAGE_SIZE = 100;

export async function callerIsStaff(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "staff",
  });
  return !error && data === true;
}

export async function readEntriesPage(supabase: SupabaseClient<Database>, page: number) {
  const from = page * ENTRY_PAGE_SIZE;
  const { data, error, count } = await supabase
    .from("entries")
    .select("id,name,phone,prize,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + ENTRY_PAGE_SIZE - 1);

  if (error) {
    console.error("Could not read staff entries", error.message);
    throw new Error("Entries are unavailable right now.");
  }

  const entries = data ?? [];
  return {
    entries,
    total: count ?? 0,
    nextPage: entries.length === ENTRY_PAGE_SIZE ? page + 1 : null,
  };
}
