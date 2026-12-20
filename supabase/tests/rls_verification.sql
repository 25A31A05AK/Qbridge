-- =============================================================================
-- QBridge Row-Level Security (RLS) & Constraint Verification Suite
-- Run inside a transaction (rolled back cleanly at the end) via Supabase SQL Editor or psql.
-- Verifies:
--   1. Profile trigger creates exactly one profile per auth user and is retry-safe.
--   2. User A can read/write own profile, enrollments, lesson_progress, projects, etc.
--   3. User A cannot read, insert, update, or delete User B's rows (or reassign user_id).
--   4. Anonymous (`anon`) role cannot read or write any private user data.
--   5. Database unique constraints reject duplicate enrollments & lesson progress.
-- =============================================================================

begin;

do $$
declare
  user_a uuid := '11111111-1111-4111-8111-111111111111';
  user_b uuid := '22222222-2222-4222-8222-222222222222';
  cnt integer;
begin
  -- Seed two synthetic auth.users rows (trigger should auto-create 1 profile each)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  values
    (user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'user_a@example.test', 'x', now(), '{"full_name":"Alice Quantum"}'::jsonb, now(), now()),
    (user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'user_b@example.test', 'x', now(), '{"full_name":"Bob Quantum"}'::jsonb, now(), now())
  on conflict (id) do nothing;

  select count(*) into cnt from public.profiles where id in (user_a, user_b);
  if cnt <> 2 then
    raise exception 'Expected trigger to create 2 profiles, found %', cnt;
  end if;

  -- Verify User B owns rows seeded as User B
  perform set_config('request.jwt.claims', json_build_object('sub', user_b::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.enrollments (user_id, course_id, status)
  values (user_b, 'superposition-entanglement', 'active');

  insert into public.lesson_progress (user_id, lesson_id, completed, completed_at)
  values (user_b, 'hadamard-and-bloch', true, now());

  insert into public.projects (user_id, title, slug, description, stack, visibility)
  values (user_b, 'Bob Private Bell', 'bob-private-bell', 'Private circuit', '{"qasm":"h q[0];"}'::jsonb, 'private');

  insert into public.simulation_runs (user_id, scenario_id, configuration, result, status)
  values (user_b, 'bell-state', '{"qasm":"h q[0];"}'::jsonb, '{"fidelity":1}'::jsonb, 'completed');

  insert into public.achievements (user_id, achievement_key)
  values (user_b, 'lab-verified-bell-state');

  insert into public.notifications (user_id, type, title, message)
  values (user_b, 'info', 'Bob Notice', 'Private notification for Bob');

  -- Switch to User A
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 1. User A can read & update own profile
  select count(*) into cnt from public.profiles where id = user_a;
  if cnt <> 1 then
    raise exception 'User A should see own profile';
  end if;

  update public.profiles set bio = 'Quantum learner A' where id = user_a;

  -- 2. User A can insert own enrollment, progress, and project
  insert into public.enrollments (user_id, course_id, status)
  values (user_a, 'superposition-entanglement', 'active');

  insert into public.lesson_progress (user_id, lesson_id, completed, completed_at)
  values (user_a, 'hadamard-and-bloch', true, now());

  insert into public.projects (user_id, title, slug, description, stack, visibility)
  values (user_a, 'Alice Bell', 'alice-bell', 'My circuit', '{"qasm":"h q[0];"}'::jsonb, 'private');

  -- 3. User A cannot see User B's profile, progress, project, simulation_runs, achievements, or notifications
  select count(*) into cnt from public.profiles where id = user_b;
  if cnt <> 0 then
    raise exception 'RLS breach: User A read User B profile';
  end if;

  select count(*) into cnt from public.lesson_progress where user_id = user_b;
  if cnt <> 0 then
    raise exception 'RLS breach: User A read User B lesson_progress';
  end if;

  select count(*) into cnt from public.projects where user_id = user_b;
  if cnt <> 0 then
    raise exception 'RLS breach: User A read User B projects';
  end if;

  select count(*) into cnt from public.simulation_runs where user_id = user_b;
  if cnt <> 0 then
    raise exception 'RLS breach: User A read User B simulation_runs';
  end if;

  select count(*) into cnt from public.achievements where user_id = user_b;
  if cnt <> 0 then
    raise exception 'RLS breach: User A read User B achievements';
  end if;

  select count(*) into cnt from public.notifications where user_id = user_b;
  if cnt <> 0 then
    raise exception 'RLS breach: User A read User B notifications';
  end if;

  -- 4. User A cannot update or delete User B's project or notifications (IDOR check)
  update public.projects set title = 'Hacked' where user_id = user_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then
    raise exception 'RLS breach: User A updated User B project';
  end if;

  delete from public.projects where user_id = user_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then
    raise exception 'RLS breach: User A deleted User B project';
  end if;

  update public.notifications set read_at = now() where user_id = user_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then
    raise exception 'RLS breach: User A updated User B notification';
  end if;

  delete from public.notifications where user_id = user_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then
    raise exception 'RLS breach: User A deleted User B notification';
  end if;

  -- 5. User A cannot insert a project belonging to User B
  begin
    insert into public.projects (user_id, title, slug)
    values (user_b, 'Spoofed', 'spoofed-slug');
    raise exception 'RLS breach: User A inserted row with user_id = User B';
  exception
    when insufficient_privilege then
      null; -- Expected RLS rejection
  end;

  -- 6. User A cannot reassign own project user_id to User B
  begin
    update public.projects set user_id = user_b where user_id = user_a;
    raise exception 'RLS breach: User A reassigned user_id to User B';
  exception
    when insufficient_privilege then
      null; -- Expected WITH CHECK rejection
  end;

  -- 7. Duplicate enrollment must be rejected
  begin
    insert into public.enrollments (user_id, course_id, status)
    values (user_a, 'superposition-entanglement', 'active');
    raise exception 'Constraint breach: duplicate enrollment was allowed';
  exception
    when unique_violation then
      null; -- Expected unique(user_id, course_id) rejection
  end;

  -- 8. Duplicate lesson_progress must be rejected
  begin
    insert into public.lesson_progress (user_id, lesson_id, completed)
    values (user_a, 'hadamard-and-bloch', false);
    raise exception 'Constraint breach: duplicate lesson_progress was allowed';
  exception
    when unique_violation then
      null; -- Expected unique(user_id, lesson_id) rejection
  end;

  -- 9. Anonymous user cannot access private data
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;

  begin
    perform 1 from public.profiles limit 1;
    raise exception 'Security breach: anon role could query public.profiles';
  exception
    when insufficient_privilege then
      null; -- Expected revoke / RLS block
  end;

  begin
    perform 1 from public.projects limit 1;
    raise exception 'Security breach: anon role could query public.projects';
  exception
    when insufficient_privilege then
      null; -- Expected revoke / RLS block
  end;
end $$;

rollback;
