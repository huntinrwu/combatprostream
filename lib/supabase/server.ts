import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// The site only ever reads, from its own server, with the service-role key.
// Nothing here runs in the browser and nobody signs in.
let adminClient: SupabaseClient | null = null;

export function createAdminClient() {
  adminClient ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return adminClient;
}
