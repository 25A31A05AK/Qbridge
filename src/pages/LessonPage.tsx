import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ExternalLink,
  NotebookPen,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { MiniCircuitWidget } from '../components/courses/MiniCircuitWidget';
import { Button, Card, EmptyState, Pill } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import { SAMPLE_COURSES } from '../data/courses';
import { getLessonNote, saveLessonNote } from '../lib/learnerStorage';
import {
  listLessonProgress,
  upsertEnrollment,
  upsertLessonProgress,
} from '../services/supabaseDataService';

export function LessonPage() {
  const { courseId, lessonId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const course = SAMPLE_COURSES.find((c) => c.id === courseId);
  const lessonIndex = course ? course.lessons.findIndex((l) => l.id === lessonId) : -1;
  const lesson = course && lessonIndex >= 0 ? course.lessons[lessonIndex] : undefined;

  const [isCompleted, setIsCompleted] = useState(false);
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [notes, setNotes] = useState<string>(() =>
    lessonId ? getLessonNote(lessonId, user?.id) : '',
  );
  const { pushToast } = useToast();

  useEffect(() => {
    if (lessonId) {
      setNotes(getLessonNote(lessonId, user?.id));
    }
  }, [lessonId, user?.id]);

  useEffect(() => {
    if (!isAuthenticated || !user || !lesson) {
      setIsCompleted(false);
      return;
    }

    let mounted = true;
    listLessonProgress(user.id)
      .then((rows) => {
        if (!mounted) return;
        const match = rows.find((r) => r.lesson_id === lesson.id);
        setIsCompleted(Boolean(match?.completed));
      })
      .catch(() => {
        // Keep lesson accessible
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user, lesson]);

  if (!course || !lesson) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title="Lesson not found"
          description="Return to the course catalog to select an available lesson."
          action={
            <Link to="/courses">
              <Button variant="primary">Browse Courses</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const prevLesson = lessonIndex > 0 ? course.lessons[lessonIndex - 1] : null;
  const nextLesson =
    lessonIndex < course.lessons.length - 1 ? course.lessons[lessonIndex + 1] : null;

  const handleToggleComplete = async () => {
    if (!isAuthenticated || !user) {
      pushToast({
        title: 'Sign in required to save progress',
        description: 'Courses and circuits stay open to explore, and signed-in accounts persist progress.',
        tone: 'info',
      });
      return;
    }
    if (savingCompletion) return;

    const next = !isCompleted;
    setSavingCompletion(true);
    try {
      await upsertEnrollment(user.id, course.id, 'active');
      await upsertLessonProgress(user.id, lesson.id, next);
      setIsCompleted(next);
      pushToast({
        title: next ? 'Lesson marked complete' : 'Lesson marked incomplete',
        description: lesson.title,
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not update lesson progress',
        description: err instanceof Error ? err.message : 'Database request failed.',
        tone: 'error',
      });
    } finally {
      setSavingCompletion(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/courses/${course.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C6C5D5] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to {course.title}
        </Link>

        {isAuthenticated ? (
          <label className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#1A1B22] px-4 py-2 text-xs font-medium text-white cursor-pointer">
            <input
              type="checkbox"
              checked={isCompleted}
              disabled={savingCompletion}
              onChange={() => void handleToggleComplete()}
              className="h-4 w-4 accent-[#00D2FF]"
            />
            <span>{isCompleted ? 'Completed' : 'Mark lesson complete'}</span>
          </label>
        ) : (
          <Link
            to={`/sign-in?redirectTo=${encodeURIComponent(`/courses/${course.id}/lessons/${lesson.id}`)}`}
            className="text-xs text-[#00D2FF] hover:underline"
          >
            Sign in to save lesson progress →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="space-y-2 border-b border-white/10 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="cyan">Lesson {lesson.number}</Pill>
                <Pill tone="neutral">{lesson.duration}</Pill>
                {isCompleted && (
                  <Pill tone="success">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Done
                  </Pill>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl text-white">{lesson.title}</h1>
              <p className="text-sm sm:text-base text-[#C6C5D5] leading-relaxed">
                {lesson.summary}
              </p>
            </div>

            <div className="space-y-6">
              {lesson.sections.map((section) => (
                <section key={section.heading} className="space-y-2.5">
                  <h2 className="text-2xl text-white">{section.heading}</h2>
                  <p className="text-sm sm:text-base text-[#C6C5D5] leading-relaxed">
                    {section.body}
                  </p>
                  {section.keyTakeaway && (
                    <div className="rounded-xl border border-[#00D2FF]/30 bg-[#00D2FF]/5 p-3.5 text-xs sm:text-sm text-[#C6C5D5]">
                      <strong className="text-[#00D2FF]">Key Takeaway: </strong>
                      {section.keyTakeaway}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </Card>

          <MiniCircuitWidget
            title={lesson.miniCircuitTitle}
            qasm={lesson.miniCircuitQasm}
            labLink={`/lab?lab=${course.linkedLabId}`}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {prevLesson ? (
              <Link to={`/courses/${course.id}/lessons/${prevLesson.id}`}>
                <Button variant="secondary">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Previous: {prevLesson.number}
                </Button>
              </Link>
            ) : (
              <span />
            )}

            {nextLesson ? (
              <Link to={`/courses/${course.id}/lessons/${nextLesson.id}`}>
                <Button variant="primary">
                  Next: {nextLesson.number} {nextLesson.title}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            ) : (
              <Link to={`/lab?lab=${course.linkedLabId}`}>
                <Button variant="cyan">
                  Practice in Quantum Lab
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            )}
          </div>
        </div>

        <aside className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <NotebookPen className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
                <h2 className="text-lg text-white">Lesson Notes</h2>
              </div>
              <span className="text-[11px] text-[#A1A1AA]">Draft scratchpad</span>
            </div>
            <textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                saveLessonNote(lesson.id, e.target.value, user?.id);
              }}
              placeholder="Write down phase observations, Bloch predictions, or questions..."
              aria-label="Lesson notes"
              rows={6}
              className="w-full rounded-xl border border-white/10 bg-[#09090B] p-3 text-xs text-white placeholder:text-[#A1A1AA]"
            />
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
              <h2 className="text-lg text-white">Resources</h2>
            </div>
            <div className="space-y-2.5">
              {lesson.resources.map((res) => (
                <Link
                  key={res.title}
                  to={res.to}
                  className="block rounded-xl border border-white/10 bg-[#09090B] p-3 hover:border-[#00D2FF]/40 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{res.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
                  </div>
                  <p className="text-[11px] text-[#A1A1AA]">{res.description}</p>
                </Link>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
