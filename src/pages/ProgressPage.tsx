import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  FolderGit2,
  FlaskConical,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button, Card, EmptyState, Pill, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/authContextStore';
import { SAMPLE_COURSES } from '../data/courses';
import { LAB_DEFINITIONS } from '../data/labs';
import {
  fetchUserDashboardData,
  type UserDashboardData,
} from '../services/supabaseDataService';

const CONCEPTS = [
  'Superposition',
  'Entanglement',
  'Phase',
  'Interference',
  'Measurement',
  'Oracles',
] as const;

export function ProgressPage() {
  const { user, profile } = useAuth();
  const [data, setData] = useState<UserDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUserDashboardData(user.id);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load learner progress.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const completedLessonSet = useMemo(() => {
    const set = new Set<string>();
    for (const row of data?.lessonProgress ?? []) {
      if (row.completed) set.add(row.lesson_id);
    }
    return set;
  }, [data]);

  const totalLessonsCount = useMemo(
    () => SAMPLE_COURSES.reduce((sum, c) => sum + c.lessons.length, 0),
    [],
  );

  const completionPct =
    totalLessonsCount > 0
      ? Math.round((completedLessonSet.size / totalLessonsCount) * 100)
      : 0;

  const solvedScenarios = useMemo(() => {
    const set = new Set<string>();
    for (const run of data?.simulationRuns ?? []) {
      if (run.status === 'completed') set.add(run.scenario_id);
    }
    return set;
  }, [data]);

  const conceptMastery = useMemo(() => {
    return CONCEPTS.map((concept) => {
      const matchingCourses = SAMPLE_COURSES.filter((c) => c.topics.includes(concept));
      const relevantLessons = matchingCourses.flatMap((c) => c.lessons);
      const doneLessons = relevantLessons.filter((l) => completedLessonSet.has(l.id)).length;
      const lessonScore =
        relevantLessons.length > 0 ? (doneLessons / relevantLessons.length) * 70 : 0;
      const solvedMatchingLabs = matchingCourses.filter((c) =>
        solvedScenarios.has(c.linkedLabId),
      ).length;
      const labScore =
        matchingCourses.length > 0 ? (solvedMatchingLabs / matchingCourses.length) * 30 : 0;
      return {
        concept,
        mastery: Math.min(100, Math.round(lessonScore + labScore)),
      };
    });
  }, [completedLessonSet, solvedScenarios]);

  const nextRecommendedLab = useMemo(() => {
    return (
      LAB_DEFINITIONS.find((lab) => !solvedScenarios.has(lab.id)) ?? LAB_DEFINITIONS[0]
    );
  }, [solvedScenarios]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-6" aria-busy="true">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <Card className="p-8 text-center space-y-4 border-rose-400/35">
          <AlertCircle className="h-7 w-7 text-rose-400 mx-auto" aria-hidden="true" />
          <h1 className="text-2xl text-white">Unable to Load Progress</h1>
          <p className="text-sm text-[#A1A1AA]">{error}</p>
          <Button variant="primary" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  const runs = data?.simulationRuns ?? [];
  const projects = data?.projects ?? [];
  const achievements = data?.achievements ?? [];
  const enrollments = data?.enrollments ?? [];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="cyan" live>
              Synced Learner Progress
            </Pill>
            <Pill tone="neutral">{profile?.full_name || user?.email}</Pill>
          </div>
          <h1 className="text-3xl sm:text-4xl text-white">Learning Progress</h1>
          <p className="text-sm text-[#A1A1AA] max-w-2xl">
            Real-time enrollments, completed lessons, saved projects, and simulation run history
            stored in PostgreSQL with Row-Level Security.
          </p>
        </div>

        <Link to={`/lab?lab=${nextRecommendedLab.id}&variant=broken`}>
          <Button variant="primary">
            Launch Next Lab <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Enrolled Courses</span>
            <CheckCircle2 className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-semibold text-white">
            {enrollments.length} / {SAMPLE_COURSES.length}
          </div>
          <div className="text-[11px] text-[#A1A1AA]">Persisted enrollments</div>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Completed Lessons</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-semibold text-white">
            {completedLessonSet.size} / {totalLessonsCount}
          </div>
          <div className="text-[11px] text-[#00D2FF] font-mono">{completionPct}% complete</div>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Simulation Runs</span>
            <FlaskConical className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-semibold text-white">{runs.length}</div>
          <div className="text-[11px] text-[#A1A1AA]">
            {solvedScenarios.size} verified lab(s)
          </div>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Saved Projects</span>
            <FolderGit2 className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-semibold text-white">{projects.length}</div>
          <div className="text-[11px] text-[#A1A1AA]">
            {achievements.length} achievement(s)
          </div>
        </Card>
      </div>

      {/* Concept Mastery Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl text-white">Concept Mastery Radar</h2>
              <p className="text-xs text-[#A1A1AA]">
                Computed from your completed lessons and verified lab runs
              </p>
            </div>
            <Pill tone="cyan">Live DB</Pill>
          </div>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart
                data={conceptMastery}
                outerRadius="52%"
                margin={{ top: 8, right: 26, bottom: 8, left: 26 }}
              >
                <PolarGrid stroke="rgba(255,255,255,0.12)" />
                <PolarAngleAxis
                  dataKey="concept"
                  tick={{ fill: '#C6C5D5', fontSize: 10 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: '#A1A1AA', fontSize: 10 }}
                />
                <Radar
                  name="Mastery (%)"
                  dataKey="mastery"
                  stroke="#00D2FF"
                  fill="#00D2FF"
                  fillOpacity={0.25}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181B',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl text-white">Concept Mastery Breakdown</h2>
              <p className="text-xs text-[#A1A1AA]">Percentage mastery by quantum topic</p>
            </div>
            <Pill tone="cyan">Live DB</Pill>
          </div>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={conceptMastery}
                margin={{ top: 10, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis
                  dataKey="concept"
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={52}
                  tick={{ fill: '#C6C5D5', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#A1A1AA', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181B',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="mastery" name="Mastery (%)" fill="#818CF8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Course Progress */}
      <section className="space-y-4">
        <h2 className="text-2xl text-white">Course Progress</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SAMPLE_COURSES.map((course) => {
            const done = course.lessons.filter((l) => completedLessonSet.has(l.id)).length;
            const pct = Math.round((done / course.lessons.length) * 100);
            const enrolled = enrollments.some((e) => e.course_id === course.id);
            return (
              <Card key={course.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono text-[#00D2FF]">
                  <span>MODULE {course.moduleNumber}</span>
                  <span>{pct}%</span>
                </div>
                <h3 className="text-lg text-white">{course.title}</h3>
                <div className="h-2 rounded-full bg-[#09090B] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#00D2FF]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#A1A1AA] pt-1">
                  <span>
                    {done}/{course.lessons.length} lessons · {enrolled ? 'Enrolled' : 'Not enrolled'}
                  </span>
                  <Link to={`/courses/${course.id}`} className="text-[#818CF8] hover:underline">
                    Open Module
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Recent Runs + Achievements + Next Lab */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl text-white">Recent Simulation Runs</h2>
            <Pill tone="neutral">{runs.length} recorded</Pill>
          </div>
          {runs.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="h-5 w-5" aria-hidden="true" />}
              title="No saved runs yet"
              description="Open the Quantum Lab or Challenges and save a simulation run to track your diagnostics."
              action={
                <Link to="/lab">
                  <Button variant="primary" size="sm">
                    Launch Lab
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {runs.slice(0, 8).map((run) => (
                <div
                  key={run.id}
                  className="rounded-xl border border-white/10 bg-[#09090B] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-white font-mono">{run.scenario_id}</div>
                    <div className="text-[#A1A1AA]">
                      {new Date(run.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Pill tone={run.status === 'completed' ? 'success' : 'warning'}>
                      {run.status}
                    </Pill>
                    <Link
                      to={`/lab?lab=${encodeURIComponent(run.scenario_id)}`}
                      className="text-[#00D2FF] hover:underline font-mono"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="lg:col-span-5 space-y-5">
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
              <h2 className="text-xl text-white">Achievements</h2>
            </div>
            {achievements.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">
                Solve a Break-the-Algorithm challenge or verify a lab circuit to earn your first
                badge.
              </p>
            ) : (
              <div className="space-y-2">
                {achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className="rounded-xl border border-white/10 bg-[#09090B] p-3 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-mono text-white">{ach.achievement_key}</span>
                    <Pill tone="cyan" className="text-[10px]">
                      Earned
                    </Pill>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card alt className="p-6 space-y-3 border-[#00D2FF]/35">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00D2FF]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              RECOMMENDED NEXT LAB
            </div>
            <h3 className="text-lg text-white">{nextRecommendedLab.title}</h3>
            <p className="text-xs text-[#C6C5D5]">{nextRecommendedLab.brokenDescription}</p>
            <Link
              to={`/lab?lab=${nextRecommendedLab.id}&variant=broken`}
              className="block pt-1"
            >
              <Button variant="cyan" size="sm" className="w-full">
                Launch Recommended Lab <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
