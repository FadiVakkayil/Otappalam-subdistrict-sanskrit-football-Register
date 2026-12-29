import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/supabase";

let cachedAdminClient: SupabaseClient<Database> | null = null;

/**
 * Trusted server-only Supabase client using SUPABASE_SECRET_KEY.
 * NEVER import this module into Client Components.
 */
export function getSupabaseAdmin(): SupabaseClient<Database> {
  if (cachedAdminClient) return cachedAdminClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY on server."
    );
  }

  cachedAdminClient = createClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedAdminClient;
}
