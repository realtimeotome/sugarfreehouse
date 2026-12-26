import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getPublicSupabaseConfig } from "./env";

export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
} as const;

/**
 * Verifies that state-changing cookie-authenticated requests come from the same origin.
 * Blocks cross-site CSRF requests while allowing normal same-origin browser/iPad requests.
 */
export function isSameOriginRequest(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser or same-origin requests without Origin header (already checked sec-fetch-site above)
    return true;
  }

  const rawHost =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    "";
  const expectedHost = rawHost.split(",")[0]?.trim().toLowerCase();
  if (!expectedHost) return false;

  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

/**
 * Cookie-authenticated Supabase server client for Route Handlers & Server Actions.
 * Uses the Publishable key + HTTP-only session cookies so RLS applies per-request.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg) return null;

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  return createServerClient(cfg.url, cfg.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: isProd,
            });
          }
        } catch {
          // Safe no-op when called from a read-only Server Component context
        }
      },
    },
  });
}

/**
 * Privileged Server-Only Admin client using SUPABASE_SECRET_KEY.
 * ONLY use in Route Handlers after explicit validation (e.g. visitor guestbook POST,
 * visitor counter RPC, owner_presence heartbeat). NEVER import into client code.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getPublicSupabaseConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!cfg || !secretKey) return null;

  return createClient(cfg.url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Verifies the current request belongs to the single configured Owner account.
 * Validates both `supabase.auth.getUser()` (server-verified JWT) AND exact UID match
 * against SUPABASE_OWNER_UID (never trusts user_metadata).
 */
export async function getVerifiedOwner(): Promise<{
  isOwner: boolean;
  userId: string | null;
  email: string | null;
}> {
  const ownerUid = process.env.SUPABASE_OWNER_UID?.trim().toLowerCase();
  if (!ownerUid) {
    return { isOwner: false, userId: null, email: null };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { isOwner: false, userId: null, email: null };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { isOwner: false, userId: null, email: null };
  }

  const isOwner = user.id.toLowerCase() === ownerUid;
  return {
    isOwner,
    userId: isOwner ? user.id : null,
    email: isOwner ? (user.email ?? null) : null,
  };
}
