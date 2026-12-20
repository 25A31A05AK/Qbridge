const COMPLETED_LESSONS_KEY = 'qbridge_completed_lessons_v1';
const LESSON_NOTES_KEY_PREFIX = 'qbridge_lesson_notes_v1';

const DEFAULT_COMPLETED = ['hadamard-and-bloch', 'cnot-and-bell-pairs', 'minus-eigenstate'];

function getNotesStorageKey(userId?: string | null): string {
  const scope = userId && userId.trim() ? userId.trim() : 'guest';
  return `${LESSON_NOTES_KEY_PREFIX}:${scope}`;
}

export function getCompletedLessons(): string[] {
  if (typeof window === 'undefined') return DEFAULT_COMPLETED;
  try {
    const raw = window.localStorage.getItem(COMPLETED_LESSONS_KEY);
    if (!raw) return DEFAULT_COMPLETED;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : DEFAULT_COMPLETED;
  } catch {
    return DEFAULT_COMPLETED;
  }
}

export function toggleLessonCompleted(lessonId: string): string[] {
  const current = new Set(getCompletedLessons());
  if (current.has(lessonId)) {
    current.delete(lessonId);
  } else {
    current.add(lessonId);
  }
  const next = Array.from(current);
  try {
    window.localStorage.setItem(COMPLETED_LESSONS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function getLessonNote(lessonId: string, userId?: string | null): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(getNotesStorageKey(userId));
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[lessonId] === 'string' ? map[lessonId] : '';
  } catch {
    return '';
  }
}

export function saveLessonNote(lessonId: string, note: string, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getNotesStorageKey(userId);
    const raw = window.localStorage.getItem(key);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[lessonId] = note;
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}
