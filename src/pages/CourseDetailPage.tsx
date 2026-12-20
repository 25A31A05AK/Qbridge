import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Clock, FlaskConical } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, Card, EmptyState, Pill } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import { SAMPLE_COURSES } from '../data/courses';
import {
  listEnrollments,
  listLessonProgress,
  upsertEnrollment,
} from '../services/supabaseDataService';

export function CourseDetailPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { pushToast } = useToast();

  const course = SAMPLE_COURSES.find((c) => c.id === courseId);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !user || !course) {
      setCompleted(new Set());
      setIsEnrolled(false);
      return;
    }

    let mounted = true;
    Promise.all([listLessonProgress(user.id), listEnrollments(user.id)])
      .then(([progressRows, enrollmentRows]) => {
        if (!mounted) return;
        const done = new Set<string>();
        for (const r of progressRows) {
          if (r.completed) done.add(r.lesson_id);
        }
        setCompleted(done);
        setIsEnrolled(enrollmentRows.some((e) => e.course_id === course.id));
      })
      .catch(() => {
        // Keep page usable if query fails
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user, course]);

  if (!course) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title="Course not found"
          description="The requested QBridge course does not exist."
          action={
            <Link to="/courses">
              <Button variant="primary">Browse Courses</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const completedCount = course.lessons.filter((l) => completed.has(l.id)).length;
  const progressPct = Math.round((completedCount / course.lessons.length) * 100);
  const nextLesson = course.lessons.find((l) => !completed.has(l.id)) ?? course.lessons[0];

  const handleStartOrContinue = async () => {
    if (isAuthenticated && user && !isEnrolled && !enrolling) {
      setEnrolling(true);
      try {
        await upsertEnrollment(user.id, course.id, 'active');
        setIsEnrolled(true);
        pushToast({ title: 'Enrolled in module', description: course.title, tone: 'success' });
      } catch (err) {
        pushToast({
          title: 'Enrollment save failed',
          description: err instanceof Error ? err.message : 'Try again.',
          tone: 'error',
        });
      } finally {
        setEnrolling(false);
      }
    }
    navigate(`/courses/${course.id}/lessons/${nextLesson.id}`);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <Link
        to="/courses"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C6C5D5] hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Courses
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 qb-card p-5 space-y-4">
          <div className="space-y-2 border-b border-white/10 pb-3">
            <div className="flex items-center justify-between text-xs font-mono text-[#00D2FF]">
              <span>MODULE {course.moduleNumber}</span>
              <span>{isAuthenticated ? `${progressPct}% complete` : 'Guest preview'}</span>
            </div>
            <div className="h-2 rounded-full bg-[#09090B] border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#00D2FF]"
                style={{ width: `${isAuthenticated ? progressPct : 0}%` }}
              />
            </div>
            <p className="text-[11px] text-[#A1A1AA]">
              {isAuthenticated
                ? isEnrolled
                  ? 'Enrolled · synced to your account'
                  : 'Click Start Lesson to enroll automatically'
                : 'Sign in to enroll and persist completion'}
            </p>
          </div>

          <nav aria-label="Course curriculum" className="space-y-2">
            {course.lessons.map((lesson) => {
              const isDone = completed.has(lesson.id);
              return (
                <Link
                  key={lesson.id}
                  to={`/courses/${course.id}/lessons/${lesson.id}`}
                  className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#09090B] p-3 hover:border-[#00D2FF]/40 transition-colors"
                >
                  {isDone ? (
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="h-4 w-4 text-[#A1A1AA] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-mono text-[#00D2FF]">Lesson {lesson.number}</div>
                    <div className="text-sm font-medium text-white">{lesson.title}</div>
                    <div className="text-[11px] text-[#A1A1AA] mt-0.5">{lesson.duration}</div>
                  </div>
                </Link>
              );
            })}
          </nav>

          <Link to={`/lab?lab=${course.linkedLabId}`} className="block pt-2">
            <Button variant="secondary" className="w-full">
              <FlaskConical className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
              Open Module Lab
            </Button>
          </Link>
        </aside>

        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="cyan" live>
                {course.level}
              </Pill>
              <Pill tone="neutral">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {course.duration}
              </Pill>
              <Pill tone="neutral">{course.labCount} hands-on labs</Pill>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl text-white">{course.title}</h1>
              <p className="text-base text-[#C6C5D5] leading-relaxed">{course.description}</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {course.topics.map((topic) => (
                <Pill key={topic} tone="indigo">
                  {topic}
                </Pill>
              ))}
            </div>

            <div className="pt-2">
              <Button
                variant="primary"
                size="lg"
                onClick={() => void handleStartOrContinue()}
                disabled={enrolling}
              >
                {completedCount > 0 ? 'Continue Learning' : 'Start Lesson 1'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-2xl text-white">Learning Outcomes</h2>
            <ul className="space-y-2.5">
              {course.learningOutcomes.map((outcome) => (
                <li
                  key={outcome}
                  className="flex items-start gap-2.5 text-sm text-[#C6C5D5] leading-relaxed"
                >
                  <CheckCircle2
                    className="h-4 w-4 text-[#00D2FF] shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <span>{outcome}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-2xl text-white">Module Lessons</h2>
            <div className="space-y-3">
              {course.lessons.map((lesson) => {
                const isDone = completed.has(lesson.id);
                return (
                  <div
                    key={lesson.id}
                    className="rounded-2xl border border-white/10 bg-[#09090B] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-mono text-[#00D2FF]">
                        <span>LESSON {lesson.number}</span>
                        <span>·</span>
                        <span>{lesson.duration}</span>
                        {isDone && (
                          <Pill tone="success" className="px-2 py-0 text-[10px]">
                            Completed
                          </Pill>
                        )}
                      </div>
                      <h3 className="text-base font-sans font-semibold text-white">
                        {lesson.title}
                      </h3>
                      <p className="text-xs text-[#A1A1AA]">{lesson.summary}</p>
                    </div>
                    <Link
                      to={`/courses/${course.id}/lessons/${lesson.id}`}
                      className="shrink-0"
                    >
                      <Button variant={isDone ? 'secondary' : 'primary'} size="sm">
                        {isDone ? 'Review' : 'Open Lesson'}
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
