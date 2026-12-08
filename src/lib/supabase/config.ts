export const supabasePublicConfig = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
};

export const isSupabaseClientConfigured = Boolean(
  supabasePublicConfig.url && supabasePublicConfig.anonKey,
);
