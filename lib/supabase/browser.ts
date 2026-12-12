import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Public, read-only connection used by the chat to load messages and hear new
// ones as they arrive. Sending goes through this site's own server.
let client: SupabaseClient | null = null;

export function browserClient(): SupabaseClient {
  client ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return client;
}
