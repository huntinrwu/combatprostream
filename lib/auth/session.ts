import { cache } from "react";
import { redirect } from "next/navigation";

import { createAdminClient, createClient } from "@/lib/supabase/server";

// Same accounts as CombatPro (shared database). Only CombatPro staff and
// admins can run the stream; everyone else just watches.
export type SessionUser = {
  id: string;
  email: string;
  fullName: string | null;
  canControl: boolean;
};

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return null;

  const { data: profile } = await createAdminClient()
    .from("profiles")
    .select("id, email, full_name, is_staff, is_admin")
    .eq("id", userId)
    .maybeSingle<{
      id: string;
      email: string;
      full_name: string | null;
      is_staff: boolean;
      is_admin: boolean;
    }>();
  if (!profile) return null;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    canControl: profile.is_staff || profile.is_admin,
  };
});

// Pages and actions call this themselves — never rely on a layout check.
export async function requireController(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/control");
  if (!user.canControl) redirect("/");
  return user;
}
