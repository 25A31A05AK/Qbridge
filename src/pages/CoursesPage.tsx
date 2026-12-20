import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Clock, FlaskConical, Search } from 'lucide-react';
import { Link } from 'react-router';
import { Button, Card, EmptyState, Pill } from '../components/ui/Primitives';
import { useAuth } from '../context/authContextStore';
import { SAMPLE_COURSES } from '../data/courses';
import { cn } from '../lib/cn';
import { listLessonProgress } from '../services/supabaseDataService';

type LevelFilter = 'All' | 'Beginner' | 'Intermediate' | 'Advanced';
type SortOption = 'module' | 'duration-asc' | 'progress-desc';

const ALL_TOPICS = [
  'Superposition',
  'Entanglement',
  'Phase',
  'Interference',
  'Measurement',
  'Oracles',
];

export function CoursesPage() {
  const { user, isAuthenticated } = useAuth();
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<LevelFilter>('All');
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('module');
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setCompletedLessonIds(new Set());
      return;
    }
    let mounted = true;
    listLessonProgress(user.id)
      .then((rows) => {
        if (!mounted) return;
        const set = new Set<string>();
        for (const row of rows) {
          if (row.completed) set.add(row.lesson_id);
        }
        setCompletedLessonIds(set);
      })
      .catch(() => {
        if (mounted) setCompletedLessonIds(new Set());
      });
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user]);

  const enrichedCourses = useMemo(() => {
    return SAMPLE_COURSES.map((course) => {
      const done = course.lessons.filter((l) => completedLessonIds.has(l.id)).length;
      const pct = Math.round((done / course.lessons.length) * 100);
      return { ...course, liveProgressPct: pct, completedCount: done };
    });
  }, [completedLessonIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = enrichedCourses.filter((c) => {
      if (level !== 'All' && c.level !== level) return false;
      if (selectedTopic && !c.topics.includes(selectedTopic)) return false;
      if (
        q &&
        !c.title.toLowerCase().includes(q) &&
        !c.description.toLowerCase().includes(q) &&
        !c.topics.some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'duration-asc') return a.durationMinutes - b.durationMinutes;
      if (sortBy === 'progress-desc') return b.liveProgressPct - a.liveProgressPct;
      return a.moduleNumber.localeCompare(b.moduleNumber);
    });
  }, [enrichedCourses, query, level, selectedTopic, sortBy]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="cyan" live>
            Guided Curriculum
          </Pill>
          <Pill tone="neutral">
            {isAuthenticated ? 'Synced with your account' : 'Sign in to save progress'}
          </Pill>
        </div>
        <h1 className="text-3xl sm:text-4xl text-white">Quantum Algorithm Courses</h1>
        <p className="text-sm sm:text-base text-[#A1A1AA] max-w-2xl">
          Interactive lessons paired with live OpenQASM 3 mini circuits and hands-on debugging labs.
        </p>
      </div>

      <Card className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search
              className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search algorithms, phase, entanglement..."
              aria-label="Search courses"
              className="w-full rounded-full border border-white/10 bg-[#09090B] pl-10 pr-4 py-2 text-sm text-white placeholder:text-[#A1A1AA]"
            />
          </div>

          <div className="md:col-span-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by difficulty">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as LevelFilter[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevel(lvl)}
                aria-pressed={level === lvl}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                  level === lvl
                    ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF]'
                    : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
                )}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="md:col-span-3 flex items-center justify-end gap-2">
            <label htmlFor="course-sort" className="text-xs text-[#A1A1AA] shrink-0">
              Sort:
            </label>
            <select
              id="course-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full rounded-full border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-white"
            >
              <option value="module">Module Order</option>
              <option value="duration-asc">Duration: Short to Long</option>
              <option value="progress-desc">Progress: High to Low</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
          <span className="text-xs text-[#A1A1AA] mr-1">Topics:</span>
          {ALL_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setSelectedTopic((prev) => (prev === topic ? null : topic))}
              aria-pressed={selectedTopic === topic}
              className={cn(
                'rounded-full border px-2.5 py-1 text-xs transition-colors',
                selectedTopic === topic
                  ? 'border-[#818CF8] bg-[#818CF8]/20 text-white'
                  : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
              )}
            >
              {topic}
            </button>
          ))}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          title="No matching courses"
          description="Clear your search query or topic filters to view all QBridge modules."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('');
                setLevel('All');
                setSelectedTopic(null);
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {filtered.map((course) => (
            <Card key={course.id} interactive className="p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#00D2FF]">
                    MODULE {course.moduleNumber}
                  </span>
                  <Pill tone={course.level === 'Beginner' ? 'cyan' : 'indigo'}>
                    {course.level}
                  </Pill>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-2xl text-white">{course.title}</h2>
                  <p className="text-xs text-[#C6C5D5]">{course.subtitle}</p>
                  <p className="text-sm text-[#A1A1AA] pt-1 leading-relaxed">
                    {course.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {course.topics.map((topic) => (
                    <Pill key={topic} tone="neutral" className="px-2.5 py-0.5 text-[11px]">
                      {topic}
                    </Pill>
                  ))}
                </div>
              </div>

              <div className="space-y-4 border-t border-white/10 pt-4">
                {isAuthenticated ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#A1A1AA]">
                        Progress ({course.completedCount}/{course.lessons.length} lessons)
                      </span>
                      <span className="font-mono text-[#00D2FF]">{course.liveProgressPct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#09090B] border border-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#00D2FF] transition-all duration-300"
                        style={{ width: `${course.liveProgressPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#A1A1AA]">
                    {course.lessons.length} interactive lessons · Free to explore
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 text-xs text-[#C6C5D5]">
                  <span className="inline-flex items-center gap-1">
                    <FlaskConical className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
                    {course.labCount} labs
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
                    {course.duration}
                  </span>
                </div>

                <Link
                  to={`/courses/${course.id}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#818CF8] px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#6366F1] hover:text-white"
                >
                  {course.liveProgressPct > 0 ? 'Continue Course' : 'Start Module'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
