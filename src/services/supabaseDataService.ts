import { sanitizeDisplayName, sanitizeSlug } from '../lib/authValidation';
import { requireSupabaseClient } from '../lib/supabase';
import { type Database, type Json } from '../types/supabase';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type EnrollmentRow = Database['public']['Tables']['enrollments']['Row'];
export type LessonProgressRow = Database['public']['Tables']['lesson_progress']['Row'];
export type SimulationRunRow = Database['public']['Tables']['simulation_runs']['Row'];
export type ProjectRow = Database['public']['Tables']['projects']['Row'];
export type AchievementRow = Database['public']['Tables']['achievements']['Row'];
export type NotificationRow = Database['public']['Tables']['notifications']['Row'];

export interface UserDashboardData {
  profile: ProfileRow | null;
  enrollments: EnrollmentRow[];
  lessonProgress: LessonProgressRow[];
  simulationRuns: SimulationRunRow[];
  projects: ProjectRow[];
  achievements: AchievementRow[];
  notifications: NotificationRow[];
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string): boolean {
  return UUID_PATTERN.test(id.trim());
}

export function sanitizeAvatarUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Avatar URL must use http or https.');
    }
    return parsed.toString();
  } catch {
    throw new Error('Avatar URL must be a valid http(s) URL.');
  }
}

/**
 * Verifies the active Supabase Auth session owns the requested userId before any
 * read, insert, update, or delete executes (defense-in-depth alongside Postgres RLS).
 */
export async function requireOwnedUserId(expectedUserId?: string): Promise<string> {
  const client = requireSupabaseClient();
  const { data, error } = await client.auth.getUser();
  const authedUser = data?.user;

  if (error || !authedUser) {
    throw new Error('Unauthorized: sign in to access your resources.');
  }
  if (!authedUser.email_confirmed_at) {
    throw new Error('Forbidden: verify your email address before accessing protected resources.');
  }
  if (expectedUserId !== undefined && expectedUserId.trim() !== authedUser.id) {
    throw new Error('Forbidden: resource ownership check failed.');
  }

  if (client.auth.mfa?.getAuthenticatorAssuranceLevel) {
    const { data: aalData } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
      throw new Error('Forbidden: complete two-factor authentication before accessing protected data.');
    }
  }

  return authedUser.id;
}

export async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', ownerId)
    .maybeSingle();
  if (error) throw new Error('Unable to load user profile.');
  return data;
}

export async function updateProfile(
  userId: string,
  updates: { full_name: string; bio?: string | null; avatar_url?: string | null },
): Promise<ProfileRow> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const safeName = sanitizeDisplayName(updates.full_name) || 'QBridge Learner';
  const safeBio =
    updates.bio !== undefined && updates.bio !== null
      ? updates.bio.trim().slice(0, 1000)
      : null;
  const safeAvatar = sanitizeAvatarUrl(updates.avatar_url);

  const { data, error } = await client
    .from('profiles')
    .update({
      full_name: safeName,
      bio: safeBio,
      avatar_url: safeAvatar,
    })
    .eq('id', ownerId)
    .select('*')
    .single();

  if (error) throw new Error('Unable to save profile changes.');
  return data;
}

export async function listEnrollments(userId: string): Promise<EnrollmentRow[]> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('enrollments')
    .select('*')
    .eq('user_id', ownerId)
    .order('enrolled_at', { ascending: false });
  if (error) throw new Error('Unable to load enrollments.');
  return data ?? [];
}

export async function upsertEnrollment(
  userId: string,
  courseId: string,
  status: EnrollmentRow['status'] = 'active',
): Promise<EnrollmentRow> {
  const ownerId = await requireOwnedUserId(userId);
  const safeCourseId = courseId.trim();
  if (!safeCourseId) {
    throw new Error('Course ID is required.');
  }
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('enrollments')
    .upsert(
      {
        user_id: ownerId,
        course_id: safeCourseId,
        status,
      },
      { onConflict: 'user_id,course_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error('Unable to save course enrollment.');
  return data;
}

export async function listLessonProgress(userId: string): Promise<LessonProgressRow[]> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('lesson_progress')
    .select('*')
    .eq('user_id', ownerId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error('Unable to load lesson progress.');
  return data ?? [];
}

export async function upsertLessonProgress(
  userId: string,
  lessonId: string,
  completed: boolean,
): Promise<LessonProgressRow> {
  const ownerId = await requireOwnedUserId(userId);
  const safeLessonId = lessonId.trim();
  if (!safeLessonId) {
    throw new Error('Lesson ID is required.');
  }
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('lesson_progress')
    .upsert(
      {
        user_id: ownerId,
        lesson_id: safeLessonId,
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      },
      { onConflict: 'user_id,lesson_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error('Unable to update lesson progress.');
  return data;
}

export async function listSimulationRuns(
  userId: string,
  limit = 25,
): Promise<SimulationRunRow[]> {
  const ownerId = await requireOwnedUserId(userId);
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit) || 25));
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('simulation_runs')
    .select('*')
    .eq('user_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(safeLimit);
  if (error) throw new Error('Unable to load simulation run history.');
  return data ?? [];
}

export async function insertSimulationRun(
  userId: string,
  input: {
    scenario_id: string;
    configuration: Json;
    result: Json;
    status: SimulationRunRow['status'];
  },
): Promise<SimulationRunRow> {
  const ownerId = await requireOwnedUserId(userId);
  const safeScenarioId = input.scenario_id.trim();
  if (!safeScenarioId) {
    throw new Error('Scenario ID is required.');
  }
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('simulation_runs')
    .insert({
      user_id: ownerId,
      scenario_id: safeScenarioId,
      configuration: input.configuration,
      result: input.result,
      status: input.status,
    })
    .select('*')
    .single();
  if (error) throw new Error('Unable to save simulation run.');
  return data;
}

export async function listProjects(userId: string): Promise<ProjectRow[]> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select('*')
    .eq('user_id', ownerId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error('Unable to load saved projects.');
  return data ?? [];
}

export async function upsertProject(
  userId: string,
  input: {
    title: string;
    slug?: string;
    description?: string;
    stack: Json;
    visibility?: ProjectRow['visibility'];
  },
): Promise<ProjectRow> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const title = input.title.trim().slice(0, 160) || 'Untitled Quantum Circuit';
  const slug = sanitizeSlug(input.slug ?? title);
  const { data, error } = await client
    .from('projects')
    .upsert(
      {
        user_id: ownerId,
        title,
        slug,
        description: (input.description ?? '').trim().slice(0, 2000),
        stack: input.stack,
        visibility: input.visibility ?? 'private',
      },
      { onConflict: 'user_id,slug' },
    )
    .select('*')
    .single();
  if (error) throw new Error('Unable to save project.');
  return data;
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  const ownerId = await requireOwnedUserId(userId);
  const safeId = projectId.trim();
  if (!isValidUuid(safeId)) {
    throw new Error('Invalid project identifier.');
  }

  const client = requireSupabaseClient();
  // Verify the record exists and is owned by the authenticated user before deleting
  const { data: existing, error: lookupError } = await client
    .from('projects')
    .select('id, user_id')
    .eq('id', safeId)
    .maybeSingle();

  if (lookupError || !existing || existing.user_id !== ownerId) {
    throw new Error('Forbidden: project not found or owned by another user.');
  }

  const { data: deleted, error } = await client
    .from('projects')
    .delete()
    .eq('id', safeId)
    .eq('user_id', ownerId)
    .select('id')
    .maybeSingle();

  if (error || !deleted) throw new Error('Unable to delete project.');
}

export async function listAchievements(userId: string): Promise<AchievementRow[]> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('achievements')
    .select('*')
    .eq('user_id', ownerId)
    .order('earned_at', { ascending: false });
  if (error) throw new Error('Unable to load achievements.');
  return data ?? [];
}

export async function grantAchievement(
  userId: string,
  achievementKey: string,
): Promise<AchievementRow> {
  const ownerId = await requireOwnedUserId(userId);
  const safeKey = achievementKey.trim();
  if (!safeKey) {
    throw new Error('Achievement key is required.');
  }
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('achievements')
    .upsert(
      {
        user_id: ownerId,
        achievement_key: safeKey,
      },
      { onConflict: 'user_id,achievement_key' },
    )
    .select('*')
    .single();
  if (error) throw new Error('Unable to record achievement.');
  return data;
}

export async function listNotifications(userId: string): Promise<NotificationRow[]> {
  const ownerId = await requireOwnedUserId(userId);
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('user_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw new Error('Unable to load notifications.');
  return data ?? [];
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const ownerId = await requireOwnedUserId(userId);
  const safeId = notificationId.trim();
  if (!isValidUuid(safeId)) {
    throw new Error('Invalid notification identifier.');
  }

  const client = requireSupabaseClient();
  // Verify the notification exists and belongs to the authenticated user before updating
  const { data: existing, error: lookupError } = await client
    .from('notifications')
    .select('id, user_id')
    .eq('id', safeId)
    .maybeSingle();

  if (lookupError || !existing || existing.user_id !== ownerId) {
    throw new Error('Forbidden: notification not found or owned by another user.');
  }

  const { data: updated, error } = await client
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', safeId)
    .eq('user_id', ownerId)
    .select('id')
    .maybeSingle();

  if (error || !updated) throw new Error('Unable to update notification.');
}

export async function fetchUserDashboardData(userId: string): Promise<UserDashboardData> {
  const ownerId = await requireOwnedUserId(userId);
  const [
    profile,
    enrollments,
    lessonProgress,
    simulationRuns,
    projects,
    achievements,
    notifications,
  ] = await Promise.all([
    fetchProfile(ownerId),
    listEnrollments(ownerId),
    listLessonProgress(ownerId),
    listSimulationRuns(ownerId),
    listProjects(ownerId),
    listAchievements(ownerId),
    listNotifications(ownerId),
  ]);

  return {
    profile,
    enrollments,
    lessonProgress,
    simulationRuns,
    projects,
    achievements,
    notifications,
  };
}
