-- ============================================================================
-- DSA Master Roadmap — Supabase schema
-- Run this once in the Supabase SQL editor (Project → SQL Editor → New query).
-- Safe to re-run: every statement is idempotent.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. problem_progress
--    One row per (user, problem). Holds the three status flags shown in the
--    UI (Solved, Favorite/Bookmarked, Revision Needed) plus per-problem notes.
-- ----------------------------------------------------------------------------
create table if not exists public.problem_progress (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  problem_id   integer not null,
  solved       boolean not null default false,
  favorite     boolean not null default false,
  revision     boolean not null default false,
  note         text not null default '',
  solved_at    timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, problem_id)
);

create index if not exists idx_problem_progress_user on public.problem_progress(user_id);

-- ----------------------------------------------------------------------------
-- 2. user_activity
--    One row per (user, date) — powers the streak counter and the
--    GitHub-style contribution calendar.
-- ----------------------------------------------------------------------------
create table if not exists public.user_activity (
  user_id       uuid not null references auth.users(id) on delete cascade,
  activity_date date not null,
  count         integer not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (user_id, activity_date)
);

-- ----------------------------------------------------------------------------
-- 3. user_settings
--    One row per user — daily/weekly goals + theme preference.
-- ----------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  daily_goal   integer not null default 3,
  weekly_goal  integer not null default 15,
  dark_mode    boolean not null default true,
  updated_at   timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- keep updated_at fresh automatically
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_problem_progress_updated on public.problem_progress;
create trigger trg_problem_progress_updated
before update on public.problem_progress
for each row execute function public.set_updated_at();

drop trigger if exists trg_user_activity_updated on public.user_activity;
create trigger trg_user_activity_updated
before update on public.user_activity
for each row execute function public.set_updated_at();

drop trigger if exists trg_user_settings_updated on public.user_settings;
create trigger trg_user_settings_updated
before update on public.user_settings
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security — every user can only ever read/write their own rows.
-- This is what actually enforces "progress is private and linked to account",
-- independent of anything the client-side JS does.
-- ----------------------------------------------------------------------------
alter table public.problem_progress enable row level security;
alter table public.user_activity    enable row level security;
alter table public.user_settings    enable row level security;

drop policy if exists "problem_progress_owner" on public.problem_progress;
create policy "problem_progress_owner"
  on public.problem_progress
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_activity_owner" on public.user_activity;
create policy "user_activity_owner"
  on public.user_activity
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_settings_owner" on public.user_settings;
create policy "user_settings_owner"
  on public.user_settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Auto-create a default settings row whenever a new user signs up, so the
-- app never has to special-case "no settings row yet".
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
