-- ============================================================================
-- NisVoice Optional Cloud Sync Schema (Supabase + Google Auth Ready)
-- Run this ONLY when you connect your Supabase project & Google Auth later.
-- Designed with Supabase Postgres Best Practices: FORCE RLS, cached auth.uid(),
-- locked search_path, zero anon access, and tombstone-safe offline sync.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. User Profile Metadata (populated cleanly on Google OAuth sign-in)
create table if not exists public.nisvoice_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  encryption_salt text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.nisvoice_profiles enable row level security;
alter table public.nisvoice_profiles force row level security;

drop policy if exists nisvoice_profiles_owner_all on public.nisvoice_profiles;
create policy nisvoice_profiles_owner_all
  on public.nisvoice_profiles
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Unified Offline-First Sync Table (spends, ious, reminders, notes, drops)
create table if not exists public.nisvoice_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 120),
  item_type text not null check (item_type in ('spend', 'iou', 'reminder', 'note', 'drop')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 65536),
  version bigint not null default 1 check (version > 0),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- Fast delta sync index scoped by tenant & modification timestamp
create index if not exists idx_nisvoice_items_user_updated
  on public.nisvoice_items (user_id, updated_at desc);

create index if not exists idx_nisvoice_items_active
  on public.nisvoice_items (user_id, item_type)
  where deleted_at is null;

alter table public.nisvoice_items enable row level security;
alter table public.nisvoice_items force row level security;

drop policy if exists nisvoice_items_owner_all on public.nisvoice_items;
create policy nisvoice_items_owner_all
  on public.nisvoice_items
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Immutable Search-Path Timestamp Trigger
create or replace function public.nisvoice_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_nisvoice_profiles_updated on public.nisvoice_profiles;
create trigger trg_nisvoice_profiles_updated
  before update on public.nisvoice_profiles
  for each row execute function public.nisvoice_set_updated_at();

drop trigger if exists trg_nisvoice_items_updated on public.nisvoice_items;
create trigger trg_nisvoice_items_updated
  before update on public.nisvoice_items
  for each row execute function public.nisvoice_set_updated_at();

-- 4. Automatic Profile Creation on First Google OAuth Sign-In
create or replace function public.nisvoice_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nisvoice_profiles (user_id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (user_id) do update
  set
    email = excluded.email,
    display_name = coalesce(excluded.display_name, public.nisvoice_profiles.display_name),
    avatar_url = coalesce(excluded.avatar_url, public.nisvoice_profiles.avatar_url),
    updated_at = now();
  return new;
end;
$$;

revoke execute on function public.nisvoice_handle_new_user() from PUBLIC, anon, authenticated;

drop trigger if exists on_auth_user_created_nisvoice on auth.users;
create trigger on_auth_user_created_nisvoice
  after insert on auth.users
  for each row execute function public.nisvoice_handle_new_user();

-- 5. Least-Privilege Grants (explicitly revoke anon access)
revoke all on public.nisvoice_profiles from anon, PUBLIC;
revoke all on public.nisvoice_items from anon, PUBLIC;
grant select, insert, update, delete on public.nisvoice_profiles to authenticated;
grant select, insert, update, delete on public.nisvoice_items to authenticated;
