import { createBrowserClient } from "@supabase/ssr";

import { isSupabaseClientConfigured, supabasePublicConfig } from "./config";

export function createSupabaseBrowserClient() {
  if (!isSupabaseClientConfigured) {
    return null;
  }

  return createBrowserClient(supabasePublicConfig.url, supabasePublicConfig.anonKey);
}
