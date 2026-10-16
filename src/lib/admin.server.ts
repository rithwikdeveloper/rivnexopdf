import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export { supabaseAdmin };

export async function isAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return !error && data === true;
}

/** Deny by default: throws unless the verified caller holds the admin role. */
export async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  if (!(await isAdmin(supabase, userId))) {
    await audit(userId, "admin.access", null, "denied");
    throw new Error("Forbidden: administrator access required");
  }
}

export async function audit(
  actorId: string | null,
  action: string,
  target: string | null,
  result: "success" | "failure" | "denied",
  details?: Record<string, Json>,
  actorLabel?: string,
) {
  const { error } = await supabaseAdmin.from("audit_log").insert({
    actor_id: actorId,
    actor_label: actorLabel ?? null,
    action,
    target,
    result,
    details: (details ?? null) as Json,
  });
  if (error) console.error("audit insert failed", error.message);
}
