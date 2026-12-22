/**
 * Public Supabase environment configuration helper.
 * Safe to import in both Client Components and Server Components.
 * NEVER reads or exposes server-only secrets (SUPABASE_SECRET_KEY, SUPABASE_OWNER_UID).
 */

export function getPublicSupabaseConfig(): { url: string; publishableKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) return null;
  if (!url.startsWith("https://") && !url.startsWith("http://")) return null;

  return { url, publishableKey };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseConfig() !== null;
}
