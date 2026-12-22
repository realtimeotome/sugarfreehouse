-- =============================================================================
-- SUGARFREEHOUSE (1호점) — Initial Supabase Schema, RLS & Server-Only RPCs
-- Target Region: Northeast Asia (Seoul, ap-northeast-2)
--
-- BEFORE RUNNING THIS IN SUPABASE SQL EDITOR:
--   1. Create your single Owner account first in Authentication -> Users -> Add user
--      (check "Auto Confirm User"), then copy your User UID.
--   2. Disable public signups in Authentication -> Sign In / Providers
--      ("Allow new users to sign up" -> OFF).
--   3. Replace '00000000-0000-0000-0000-000000000000' below with YOUR real Owner UID!
--   4. Click "Run" in Supabase SQL Editor. Safe to re-run (idempotent).
-- =============================================================================

-- Ensure pgcrypto / gen_random_uuid availability
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Single Owner Authorization Helper (NO duplicate app_admins table, NO user_metadata)
-- -----------------------------------------------------------------------------
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
     and auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid;
$$;

revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated;

-- Ensure schema usage for PostgREST roles (safe when "Grant API access automatically" is OFF)
grant usage on schema public to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Public-Readable / Owner-Writable Archives
-- -----------------------------------------------------------------------------

-- 2.1 Cinema Archive (1F Lounge · TV)
create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('watched', 'watchlist')),
  title text not null,
  director text not null default '',
  year integer,
  rating numeric(2,1),
  review text not null default '',
  poster_url text,
  tags text[] not null default '{}',
  watch_count integer not null default 0 check (watch_count >= 0),
  watched_date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2.2 Reading Archive (2F Study · Bookshelf)
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('finished', 'reading', 'to-read')),
  title text not null,
  author text not null default '',
  publisher text not null default '',
  pages integer,
  format text not null default 'paper' check (format in ('paper', 'ebook', 'audio', 'library')),
  rating numeric(2,1),
  quote text not null default '',
  review text not null default '',
  cover_url text,
  tags text[] not null default '{}',
  read_count integer not null default 0 check (read_count >= 0),
  finished_date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2.3 Dining Archive (1F Dining · DiningTable)
-- Includes per-item privacy controls (hide_area_public, date_precision: 'day' | 'month')
create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('visited', 'want-to-try')),
  name text not null,
  place text not null default '',
  area text not null default '',
  category text not null default 'cafe' check (category in ('cafe', 'meal', 'dessert', 'drink', 'snack')),
  map_url text,
  rating numeric(2,1),
  note text not null default '',
  photo_url text,
  tags text[] not null default '{}',
  visit_count integer not null default 0 check (visit_count >= 0),
  visited_date text not null default '',
  is_favorite boolean not null default false,
  hide_area_public boolean not null default false,
  date_precision text not null default 'day' check (date_precision in ('day', 'month')),
  created_at timestamptz not null default now()
);

-- 2.4 My Recipes (1F Kitchen · KitchenBar)
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('kitchen', 'want-to-cook')),
  title text not null,
  category text not null default 'meal' check (category in ('meal', 'cafe-drink', 'dessert', 'snack', 'sauce')),
  servings text not null default '',
  cook_time text not null default '',
  difficulty text not null default 'easy' check (difficulty in ('easy', 'medium', 'chef')),
  ingredients text[] not null default '{}',
  steps text[] not null default '{}',
  twist text not null default '',
  source_url text,
  photo_url text,
  tags text[] not null default '{}',
  cooked_count integer not null default 0 check (cooked_count >= 0),
  date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2.5 Beauty & Scent (1F Vanity · PowderVanity)
create table if not exists public.beauty_items (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('shelf', 'empties', 'wishlist')),
  name text not null,
  brand text not null default '',
  category text not null default 'perfume' check (category in ('perfume', 'skincare', 'makeup', 'body-hair', 'etc')),
  scent text not null default '',
  repurchase text check (repurchase is null or repurchase in ('yes', 'maybe', 'no')),
  rating numeric(2,1),
  note text not null default '',
  source_url text,
  photo_url text,
  tags text[] not null default '{}',
  bottles_count integer not null default 0 check (bottles_count >= 0),
  date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. Mixed Public / Private Archives (RLS strictly hides Private rows from anon)
-- -----------------------------------------------------------------------------

-- 3.1 Daily Routine (1F Vanity · VanityMirror) — default PRIVATE
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slot text not null default 'anytime' check (slot in ('am', 'pm', 'anytime', 'weekly')),
  category text not null default 'skincare' check (category in ('skincare', 'body', 'health', 'study', 'home', 'etc')),
  repeat_days integer[] not null default '{0,1,2,3,4,5,6}',
  duration_min integer,
  note text not null default '',
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.routine_daily_logs (
  date_key text primary key,
  completed_ids text[] not null default '{}',
  skipped_ids text[] not null default '{}',
  condition_note text not null default '',
  is_note_public boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.routine_todos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  due_date text not null,
  completed boolean not null default false,
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  created_at timestamptz not null default now()
);

-- 3.2 Scrapbook (2F Study · WorkDesk)
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'illustration' check (category in ('illustration', 'graphic', 'photo', 'motion', 'wip', 'etc')),
  media_url text not null,
  is_animated boolean not null default false,
  aspect_ratio numeric(6,4),
  tool text not null default '',
  note text not null default '',
  source_url text,
  tags text[] not null default '{}',
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3.3 Night Notes (2F Bedroom · Bed) — default PRIVATE
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'diary' check (kind in ('diary', 'dream', 'thought')),
  title text not null default '',
  content text not null,
  mood text not null default 'calm' check (mood in ('calm', 'hazy', 'lucid', 'restless', 'dreamy')),
  photo_url text,
  tags text[] not null default '{}',
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3.4 Wardrobe & Wishlist (2F Dressing · Closet)
create table if not exists public.closet_items (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'owned' check (status in ('owned', 'wishlist')),
  name text not null,
  brand text not null default '',
  category text not null default 'top' check (category in ('outer', 'top', 'bottom', 'dress', 'shoes', 'bag', 'acc', 'etc')),
  price text not null default '',
  spec text not null default '',
  note text not null default '',
  source_url text,
  photo_url text,
  tags text[] not null default '{}',
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3.5 Lookbook (2F Dressing · DressMirror) — default PRIVATE
create table if not exists public.lookbook_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  season text not null default 'spring' check (season in ('spring', 'summer', 'fall', 'winter')),
  photo_url text not null,
  wearing text[] not null default '{}',
  note text not null default '',
  tags text[] not null default '{}',
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  date text not null default '',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3.6 Desktop Quick Memo (MEMO.TXT) — default PRIVATE
create table if not exists public.quick_memos (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  content text not null,
  category text not null default 'note' check (category in ('note', 'idea', 'link', 'list', 'etc')),
  pinned boolean not null default false,
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.7 Calendar Events — is_public ALWAYS defaults to FALSE (private)
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  date_key text not null,
  time text not null default '00:00',
  title text not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3.8 Custom Tags Registry
create table if not exists public.custom_tags (
  archive_key text not null,
  tag text not null,
  created_at timestamptz not null default now(),
  primary key (archive_key, tag)
);

-- -----------------------------------------------------------------------------
-- 4. Guestbook (Instant Publish via Server API ONLY — NO direct anon INSERT/UPDATE)
-- -----------------------------------------------------------------------------
create table if not exists public.guestbook_entries (
  id uuid primary key default gen_random_uuid(),
  author text not null check (char_length(author) between 1 and 32),
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.guestbook_replies (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.guestbook_entries(id) on delete cascade,
  author text not null check (char_length(author) between 1 and 32),
  message text not null check (char_length(message) between 1 and 300),
  is_owner_reply boolean not null default false,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. Visitor Counter & Owner Presence (Server-Only Writes / Strict Privacy)
-- -----------------------------------------------------------------------------
create table if not exists public.site_stats (
  key text primary key,
  count bigint not null default 0
);

insert into public.site_stats (key, count)
values ('visitors', 0)
on conflict (key) do nothing;

create or replace function public.increment_visitor_count()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  next_count bigint;
begin
  update public.site_stats
     set count = count + 1
   where key = 'visitors'
  returning count into next_count;
  return coalesce(next_count, 0);
end;
$$;

-- Server-only RPC: visitors (anon/authenticated) CANNOT invoke this directly; service_role only
revoke all on function public.increment_visitor_count() from public, anon, authenticated;
grant execute on function public.increment_visitor_count() to service_role;

-- Owner Presence table: completely hidden from anon (visitor API returns { online, country } only)
create table if not exists public.owner_presence (
  session_id text primary key,
  country text not null default 'Kr',
  last_seen timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. Enable RLS on EVERY table + Explicit Grants & Policies
-- -----------------------------------------------------------------------------
alter table public.movies enable row level security;
alter table public.books enable row level security;
alter table public.foods enable row level security;
alter table public.recipes enable row level security;
alter table public.beauty_items enable row level security;
alter table public.routines enable row level security;
alter table public.routine_daily_logs enable row level security;
alter table public.routine_todos enable row level security;
alter table public.works enable row level security;
alter table public.diary_entries enable row level security;
alter table public.closet_items enable row level security;
alter table public.lookbook_entries enable row level security;
alter table public.quick_memos enable row level security;
alter table public.calendar_events enable row level security;
alter table public.custom_tags enable row level security;
alter table public.guestbook_entries enable row level security;
alter table public.guestbook_replies enable row level security;
alter table public.site_stats enable row level security;
alter table public.owner_presence enable row level security;

-- Explicit service_role grants (required when Supabase "Grant API access automatically" is OFF)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function public.increment_visitor_count() to service_role;

-- Explicit table grants (read-only for anon; authenticated owner gated by RLS is_owner())
grant select on public.movies, public.books, public.foods, public.recipes,
  public.beauty_items, public.routines, public.routine_todos, public.works,
  public.diary_entries, public.closet_items, public.lookbook_entries,
  public.quick_memos, public.calendar_events, public.custom_tags,
  public.guestbook_entries, public.guestbook_replies, public.site_stats
  to anon, authenticated;

grant insert, update, delete on public.movies, public.books, public.foods, public.recipes,
  public.beauty_items, public.routines, public.routine_daily_logs, public.routine_todos,
  public.works, public.diary_entries, public.closet_items, public.lookbook_entries,
  public.quick_memos, public.calendar_events, public.custom_tags,
  public.guestbook_entries, public.guestbook_replies
  to authenticated;

grant select on public.routine_daily_logs to authenticated;

-- Explicitly ensure anon has ZERO access to owner_presence and routine_daily_logs
revoke all on public.owner_presence from anon, authenticated;
revoke all on public.routine_daily_logs from anon;

-- Helper macro style: drop & recreate policies so script is safely re-runnable
do $$
declare
  pub_tables text[] := array['movies', 'books', 'foods', 'recipes', 'beauty_items', 'custom_tags'];
  vis_tables text[] := array['routines', 'routine_todos', 'works', 'diary_entries', 'closet_items', 'lookbook_entries', 'quick_memos'];
  t text;
begin
  -- Pure public-read / owner-write tables
  foreach t in array pub_tables loop
    execute format('drop policy if exists "%s_select_public" on public.%I', t, t);
    execute format('drop policy if exists "%s_owner_write" on public.%I', t, t);
    execute format('create policy "%s_select_public" on public.%I for select to anon, authenticated using (true)', t, t);
    execute format('create policy "%s_owner_write" on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t, t);
  end loop;

  -- Mixed public/private tables (strict visibility = 'public' filter for visitors)
  foreach t in array vis_tables loop
    execute format('drop policy if exists "%s_select_visible" on public.%I', t, t);
    execute format('drop policy if exists "%s_owner_all" on public.%I', t, t);
    execute format('create policy "%s_select_visible" on public.%I for select to anon, authenticated using (visibility = ''public'' or public.is_owner())', t, t);
    execute format('create policy "%s_owner_all" on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t, t);
  end loop;
end $$;

-- Routine Daily Logs: Owner-only direct access (public routine heatmap fetched via safe server endpoint)
drop policy if exists "routine_daily_logs_owner_all" on public.routine_daily_logs;
create policy "routine_daily_logs_owner_all" on public.routine_daily_logs
  for all to authenticated
  using (public.is_owner())
  with check (public.is_owner());

-- Calendar Events: public only when is_public = true, full access for Owner
drop policy if exists "calendar_select_visible" on public.calendar_events;
drop policy if exists "calendar_owner_all" on public.calendar_events;
create policy "calendar_select_visible" on public.calendar_events
  for select to anon, authenticated
  using (is_public = true or public.is_owner());
create policy "calendar_owner_all" on public.calendar_events
  for all to authenticated
  using (public.is_owner())
  with check (public.is_owner());

-- Guestbook: everyone reads; ONLY server API (sb_secret) inserts; ONLY Owner deletes
drop policy if exists "guestbook_entries_select" on public.guestbook_entries;
drop policy if exists "guestbook_entries_owner_delete" on public.guestbook_entries;
create policy "guestbook_entries_select" on public.guestbook_entries
  for select to anon, authenticated using (true);
create policy "guestbook_entries_owner_delete" on public.guestbook_entries
  for delete to authenticated using (public.is_owner());

drop policy if exists "guestbook_replies_select" on public.guestbook_replies;
drop policy if exists "guestbook_replies_owner_delete" on public.guestbook_replies;
create policy "guestbook_replies_select" on public.guestbook_replies
  for select to anon, authenticated using (true);
create policy "guestbook_replies_owner_delete" on public.guestbook_replies
  for delete to authenticated using (public.is_owner());

-- Site Stats: read-only (updates exclusively via server-only increment_visitor_count RPC)
drop policy if exists "site_stats_select" on public.site_stats;
create policy "site_stats_select" on public.site_stats
  for select to anon, authenticated using (true);

-- Owner Presence: ZERO direct policies (accessed exclusively via server API with sb_secret)

-- Helpful indexes for fast sorting & filtering
create index if not exists idx_calendar_date_key on public.calendar_events (date_key);
create index if not exists idx_guestbook_replies_entry_id on public.guestbook_replies (entry_id);
create index if not exists idx_owner_presence_last_seen on public.owner_presence (last_seen);
