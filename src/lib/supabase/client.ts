import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./config";

let browserClient: SupabaseClient<Database> | null = null;

export function createClient(): SupabaseClient<Database> | null {
  const { url, publishableKey, configured } = supabaseEnv();
  if (!configured) return null;
  if (!browserClient) {
    browserClient = createBrowserClient<Database>(url, publishableKey);
  }
  return browserClient;
}
