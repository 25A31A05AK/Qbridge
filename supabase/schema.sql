-- =============================================================================
-- QBridge Database Schema (DRAFT ONLY — review & test before applying)
-- Target: Supabase Postgres
-- =============================================================================
-- RLS & Security Notes:
-- 1. Enable Row Level Security (RLS) on ALL tables below before exposing via PostgREST.
-- 2. Wrap auth.uid() inside (select auth.uid()) in RLS policies so Postgres caches
--    the initPlan per statement instead of re-evaluating per row.
-- 3. Public catalog tables (courses, modules, lessons, labs, achievements) allow
--    authenticated/anon SELECT; writes require service_role only.
-- 4. Learner-owned tables (profiles, enrollments, lesson_progress, circuits,
--    lab_attempts, diagnoses, concept_mastery, user_achievements, notifications)
--    restrict SELECT/INSERT/UPDATE/DELETE to (select auth.uid()) = user_id.
-- 5. Challenges allow SELECT when visibility = 'public' OR creator_id = (select auth.uid()).
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  bio text not null default '',
  avatar_url text,
  github_handle text,
  skills text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. courses
create table if not exists public.courses (
  id text primary key,
  module_number text not null,
  title text not null,
  subtitle text not null,
  description text not null,
  level text not null check (level in ('Beginner', 'Intermediate', 'Advanced')),
  topics text[] not null default '{}',
  duration_minutes integer not null check (duration_minutes > 0),
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. modules
create table if not exists public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  position integer not null,
  title text not null,
  summary text not null default ''
);
create index if not exists idx_modules_course_id on public.modules (course_id, position);

-- 4. lessons
create table if not exists public.lessons (
  id text primary key,
  course_id text not null references public.courses (id) on delete cascade,
  module_id uuid references public.modules (id) on delete set null,
  position integer not null,
  lesson_number text not null,
  title text not null,
  duration_minutes integer not null check (duration_minutes > 0),
  content_json jsonb not null default '[]'::jsonb,
  mini_circuit_qasm text not null
);
create index if not exists idx_lessons_course_id on public.lessons (course_id, position);

-- 5. enrollments
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  unique (user_id, course_id)
);
create index if not exists idx_enrollments_user_id on public.enrollments (user_id);

-- 6. lesson_progress
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id text not null references public.lessons (id) on delete cascade,
  completed boolean not null default false,
  notes text not null default '',
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);
create index if not exists idx_lesson_progress_user_id on public.lesson_progress (user_id);

-- 7. labs
create table if not exists public.labs (
  id text primary key,
  title text not null,
  subtitle text not null,
  difficulty text not null check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  num_qubits integer not null check (num_qubits between 1 and 12),
  goal text not null,
  reference_qasm text not null,
  broken_qasm text not null,
  diagnosis_context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 8. circuits
create table if not exists public.circuits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lab_id text references public.labs (id) on delete set null,
  title text not null,
  qasm_source text not null,
  num_qubits integer not null check (num_qubits between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_circuits_user_id on public.circuits (user_id, updated_at desc);

-- 9. lab_attempts
create table if not exists public.lab_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lab_id text not null references public.labs (id) on delete cascade,
  submitted_qasm text not null,
  passed boolean not null default false,
  fidelity double precision not null check (fidelity between 0 and 1),
  created_at timestamptz not null default now()
);
create index if not exists idx_lab_attempts_user_lab on public.lab_attempts (user_id, lab_id, created_at desc);

-- 10. diagnoses
create table if not exists public.diagnoses (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.lab_attempts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  bug_class text not null,
  first_diverging_slice integer,
  affected_qubits integer[] not null default '{}',
  summary text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_diagnoses_attempt_id on public.diagnoses (attempt_id);
create index if not exists idx_diagnoses_user_id on public.diagnoses (user_id);

-- 11. concept_mastery
create table if not exists public.concept_mastery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  concept text not null,
  score integer not null check (score between 0 and 100),
  updated_at timestamptz not null default now(),
  unique (user_id, concept)
);
create index if not exists idx_concept_mastery_user_id on public.concept_mastery (user_id);

-- 12. challenges
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references public.profiles (id) on delete set null,
  base_lab_id text not null references public.labs (id) on delete cascade,
  title text not null,
  algorithm text not null,
  difficulty text not null check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  target_bug_class text not null,
  broken_qasm text not null,
  visibility text not null check (visibility in ('public', 'unlisted', 'cohort')),
  created_at timestamptz not null default now()
);
create index if not exists idx_challenges_visibility on public.challenges (visibility, created_at desc);
create index if not exists idx_challenges_creator on public.challenges (creator_id);

-- 13. achievements
create table if not exists public.achievements (
  id text primary key,
  title text not null,
  criteria text not null
);

-- 14. user_achievements
create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id text not null references public.achievements (id) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);
create index if not exists idx_user_achievements_user on public.user_achievements (user_id);

-- 15. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user_unread on public.notifications (user_id, read, created_at desc);

-- =============================================================================
-- Draft RLS Enablement & Example Policies
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.labs enable row level security;
alter table public.circuits enable row level security;
alter table public.lab_attempts enable row level security;
alter table public.diagnoses enable row level security;
alter table public.concept_mastery enable row level security;
alter table public.challenges enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.notifications enable row level security;

-- Example Policies (extend for all user-owned tables in production):
create policy "Public read courses" on public.courses for select using (true);
create policy "Public read modules" on public.modules for select using (true);
create policy "Public read lessons" on public.lessons for select using (true);
create policy "Public read labs" on public.labs for select using (true);
create policy "Public read achievements" on public.achievements for select using (true);

create policy "Users manage own profile"
  on public.profiles for all
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users manage own circuits"
  on public.circuits for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users read public or own challenges"
  on public.challenges for select
  using (visibility = 'public' or (select auth.uid()) = creator_id);
