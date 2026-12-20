-- =============================================================================
-- Migration: 20261219000100_qbridge_core_schema.sql
-- Purpose: Core user profile and persisted learner data tables for QBridge.
-- Note: Authentication credentials live strictly in auth.users (managed by Supabase Auth).
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Timestamp maintenance helper
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. public.profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default 'QBridge Learner'
    constraint profiles_full_name_length check (char_length(trim(full_name)) between 1 and 120),
  avatar_url text
    constraint profiles_avatar_url_length check (avatar_url is null or char_length(avatar_url) <= 500),
  bio text
    constraint profiles_bio_length check (bio is null or char_length(bio) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_set_updated_at on public.profiles;
create trigger trg_profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Automatic & idempotent profile creation on auth.users signup
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw_name text;
  safe_name text;
begin
  raw_name := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    ''
  );
  safe_name := left(regexp_replace(trim(raw_name), '\s+', ' ', 'g'), 120);
  if safe_name = '' then
    safe_name := 'QBridge Learner';
  end if;

  insert into public.profiles (id, full_name)
  values (new.id, safe_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Prevent direct RPC calls to the trigger function from API roles
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 4. public.enrollments
-- -----------------------------------------------------------------------------
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id text not null
    constraint enrollments_course_id_not_blank check (char_length(trim(course_id)) between 1 and 120),
  status text not null default 'active'
    constraint enrollments_status_check check (status in ('active', 'completed', 'paused')),
  enrolled_at timestamptz not null default now(),
  constraint enrollments_user_course_unique unique (user_id, course_id)
);

create index if not exists idx_enrollments_user_id on public.enrollments (user_id);
create index if not exists idx_enrollments_course_id on public.enrollments (course_id);
create index if not exists idx_enrollments_user_enrolled_at on public.enrollments (user_id, enrolled_at desc);

-- -----------------------------------------------------------------------------
-- 5. public.lesson_progress
-- -----------------------------------------------------------------------------
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id text not null
    constraint lesson_progress_lesson_id_not_blank check (char_length(trim(lesson_id)) between 1 and 120),
  completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint lesson_progress_user_lesson_unique unique (user_id, lesson_id)
);

create index if not exists idx_lesson_progress_user_id on public.lesson_progress (user_id);
create index if not exists idx_lesson_progress_lesson_id on public.lesson_progress (lesson_id);
create index if not exists idx_lesson_progress_user_updated_at on public.lesson_progress (user_id, updated_at desc);

drop trigger if exists trg_lesson_progress_set_updated_at on public.lesson_progress;
create trigger trg_lesson_progress_set_updated_at
  before update on public.lesson_progress
  for each row
  execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. public.simulation_runs
-- -----------------------------------------------------------------------------
create table if not exists public.simulation_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  scenario_id text not null
    constraint simulation_runs_scenario_id_not_blank check (char_length(trim(scenario_id)) between 1 and 120),
  configuration jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  status text not null default 'completed'
    constraint simulation_runs_status_check check (status in ('completed', 'diagnosed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_simulation_runs_user_id on public.simulation_runs (user_id);
create index if not exists idx_simulation_runs_user_created_at on public.simulation_runs (user_id, created_at desc);
create index if not exists idx_simulation_runs_scenario_id on public.simulation_runs (scenario_id);

-- -----------------------------------------------------------------------------
-- 7. public.projects (saved user circuits & custom challenges)
-- -----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null
    constraint projects_title_length check (char_length(trim(title)) between 1 and 160),
  slug text not null
    constraint projects_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 1 and 120),
  description text not null default ''
    constraint projects_description_length check (char_length(description) <= 2000),
  stack jsonb not null default '{}'::jsonb,
  visibility text not null default 'private'
    constraint projects_visibility_check check (visibility in ('private', 'unlisted', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_user_slug_unique unique (user_id, slug)
);

create index if not exists idx_projects_user_id on public.projects (user_id);
create index if not exists idx_projects_user_updated_at on public.projects (user_id, updated_at desc);

drop trigger if exists trg_projects_set_updated_at on public.projects;
create trigger trg_projects_set_updated_at
  before update on public.projects
  for each row
  execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. public.achievements
-- -----------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_key text not null
    constraint achievements_key_not_blank check (char_length(trim(achievement_key)) between 1 and 120),
  earned_at timestamptz not null default now(),
  constraint achievements_user_key_unique unique (user_id, achievement_key)
);

create index if not exists idx_achievements_user_id on public.achievements (user_id);
create index if not exists idx_achievements_user_earned_at on public.achievements (user_id, earned_at desc);

-- -----------------------------------------------------------------------------
-- 9. public.notifications
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null default 'info'
    constraint notifications_type_check check (type in ('info', 'success', 'warning', 'diagnosis')),
  title text not null
    constraint notifications_title_length check (char_length(trim(title)) between 1 and 200),
  message text not null
    constraint notifications_message_length check (char_length(trim(message)) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_id on public.notifications (user_id);
create index if not exists idx_notifications_user_created_at on public.notifications (user_id, created_at desc);
