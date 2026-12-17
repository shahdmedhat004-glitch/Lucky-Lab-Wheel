import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

export type SpinClaim = Database["public"]["Tables"]["spin_claims"]["Row"];
type ClaimUpdate = Database["public"]["Tables"]["spin_claims"]["Update"];

export async function findDeviceClaim(deviceHash: string): Promise<SpinClaim | null> {
  const { data, error } = await supabaseAdmin
    .from("spin_claims")
    .select("*")
    .eq("device_hash", deviceHash)
    .maybeSingle();
  if (error) throw new Error("Could not load your first spin. Please try again.");
  return data;
}

export async function createClaim(name: string, phone: string, deviceHash: string) {
  const { data, error } = await supabaseAdmin
    .from("spin_claims")
    .insert({ name, phone, device_hash: deviceHash })
    .select("*")
    .single();
  if (error?.code === "23505") return null;
  if (error || !data) throw new Error("Could not reserve your spin. Please try again.");
  return data;
}

export async function updateClaim(id: string, deviceHash: string, fields: ClaimUpdate) {
  const { data, error } = await supabaseAdmin
    .from("spin_claims")
    .update(fields)
    .eq("id", id)
    .eq("device_hash", deviceHash)
    .select("*")
    .single();
  if (error || !data) throw new Error("Could not update your prize. Please try again.");
  return data;
}

export async function discardPendingClaim(id: string, deviceHash: string) {
  const { error } = await supabaseAdmin
    .from("spin_claims")
    .delete()
    .eq("id", id)
    .eq("device_hash", deviceHash)
    .is("prize", null);
  if (error) throw new Error("Could not reset the failed reservation. Please try again.");
}

export async function acquireSave(id: string, deviceHash: string) {
  const { data, error } = await supabaseAdmin.rpc("acquire_spin_save", {
    claim_id: id,
    caller_device_hash: deviceHash,
  });
  if (error) throw new Error("Saving is unavailable. Please try again.");
  return data;
}

export async function mirrorClaim(claim: SpinClaim) {
  if (!claim.prize) throw new Error("Invalid prize.");
  const { error } = await supabaseAdmin
    .from("entries")
    .insert({ id: claim.id, name: claim.name, phone: claim.phone, prize: claim.prize });
  if (error && error.code !== "23505")
    throw new Error("Could not save your prize. Please try again.");
}
