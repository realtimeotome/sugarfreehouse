-- =============================================================================
-- SUGARFREEHOUSE — Patch 002: Grant service_role access to public tables & RPC
-- Needed when Supabase project was created with
-- "Grant API access to new tables automatically" turned OFF.
-- Safe to run multiple times; anon/authenticated restrictions remain untouched.
-- =============================================================================

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function public.increment_visitor_count() to service_role;
