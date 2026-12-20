import React, { useCallback, useEffect, useState } from 'react';
import { Award, Code2, ExternalLink, Settings, Trash2, User } from 'lucide-react';
import { Link } from 'react-router';
import { Button, Card, EmptyState, Pill, Skeleton } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import { SAMPLE_COURSES } from '../data/courses';
import {
  deleteProject,
  fetchUserDashboardData,
  updateProfile,
  type UserDashboardData,
} from '../services/supabaseDataService';

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const { pushToast } = useToast();

  const [dashboard, setDashboard] = useState<UserDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchUserDashboardData(user.id);
      setDashboard(data);
      setFullName(data.profile?.full_name ?? profile?.full_name ?? '');
      setBio(data.profile?.bio ?? '');
      setAvatarUrl(data.profile?.avatar_url ?? '');
    } catch (err) {
      pushToast({
        title: 'Unable to load profile',
        description: err instanceof Error ? err.message : 'Database request failed.',
        tone: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [user, profile?.full_name, pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    try {
      await updateProfile(user.id, {
        full_name: fullName,
        bio: bio.trim() || null,
        avatar_url: avatarUrl.trim() || null,
      });
      await refreshProfile();
      pushToast({ title: 'Profile saved', tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save profile.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!user) return;
    try {
      await deleteProject(user.id, projectId);
      setDashboard((prev) =>
        prev ? { ...prev, projects: prev.projects.filter((p) => p.id !== projectId) } : prev,
      );
      pushToast({ title: 'Project deleted', tone: 'info' });
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete project.',
        tone: 'error',
      });
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-6" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-4 h-80" />
          <Skeleton className="lg:col-span-8 h-80" />
        </div>
      </div>
    );
  }

  const enrollments = dashboard?.enrollments ?? [];
  const projects = dashboard?.projects ?? [];
  const achievements = dashboard?.achievements ?? [];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Pill tone="cyan" live>
            Verified Account
          </Pill>
          <Pill tone="neutral">{user?.email}</Pill>
        </div>
        <Link to="/settings">
          <Button variant="secondary" size="sm">
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Settings
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-4 p-6 space-y-5">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${fullName || 'Learner'} avatar`}
                className="h-14 w-14 rounded-full border border-[#00D2FF]/40 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/15 text-[#00D2FF]">
                <User className="h-6 w-6" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-2xl text-white truncate">{fullName || 'QBridge Learner'}</h1>
              <p className="text-xs text-[#A1A1AA] truncate">{user?.email}</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3.5">
            <label className="block space-y-1 text-xs">
              <span className="text-[#C6C5D5]">Full Name</span>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-white"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-[#C6C5D5]">Bio</span>
              <textarea
                value={bio}
                maxLength={1000}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder="Share your quantum learning goals..."
                className="w-full rounded-xl border border-white/10 bg-[#09090B] p-2.5 text-xs text-white"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-[#C6C5D5]">Avatar URL (optional)</span>
              <input
                type="url"
                maxLength={500}
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-white"
              />
            </label>

            <Button type="submit" variant="primary" size="sm" className="w-full" disabled={saving}>
              {saving ? 'Saving…' : 'Save Profile'}
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-xl text-white">Enrolled Courses</h2>
            {enrollments.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">
                You haven&apos;t enrolled in a course yet.{' '}
                <Link to="/courses" className="text-[#00D2FF] hover:underline">
                  Browse courses
                </Link>
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {enrollments.map((enr) => {
                  const course = SAMPLE_COURSES.find((c) => c.id === enr.course_id);
                  return (
                    <Link
                      key={enr.id}
                      to={`/courses/${enr.course_id}`}
                      className="rounded-xl border border-white/10 bg-[#09090B] p-4 hover:border-[#00D2FF]/40 transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-mono text-[#00D2FF]">
                        <span>MODULE {course?.moduleNumber ?? '—'}</span>
                        <span>{enr.status}</span>
                      </div>
                      <div className="text-sm font-semibold text-white">
                        {course?.title ?? enr.course_id}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
                <h2 className="text-xl text-white">Saved Projects &amp; Circuits</h2>
              </div>
              <Link to="/lab">
                <Button variant="secondary" size="sm">
                  Open Lab
                </Button>
              </Link>
            </div>
            {projects.length === 0 ? (
              <EmptyState
                title="No saved projects"
                description="Save any circuit from the Quantum Lab or publish a custom challenge to see it here."
              />
            ) : (
              <div className="space-y-2.5">
                {projects.map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-xl border border-white/10 bg-[#09090B] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{proj.title}</div>
                      <div className="text-[#A1A1AA]">
                        {proj.visibility} · updated {new Date(proj.updated_at).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/lab"
                        className="inline-flex items-center gap-1 text-[#00D2FF] hover:underline"
                      >
                        Lab <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProject(proj.id)}
                        aria-label={`Delete ${proj.title}`}
                        className="text-[#A1A1AA] hover:text-rose-300 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
              <h2 className="text-xl text-white">Achievements</h2>
            </div>
            {achievements.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">No achievements earned yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className="rounded-xl border border-white/10 bg-[#09090B] p-3.5 space-y-1.5"
                  >
                    <Pill tone="cyan" className="text-[10px]">
                      Earned
                    </Pill>
                    <div className="text-xs font-mono font-semibold text-white">
                      {ach.achievement_key}
                    </div>
                    <p className="text-[11px] text-[#A1A1AA]">
                      {new Date(ach.earned_at).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
