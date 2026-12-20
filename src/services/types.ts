import { type ChallengeDefinition } from '../data/challenges';
import { type CourseDefinition } from '../data/courses';
import { type LabDefinition } from '../data/labs';
import { type DiagnosisFinding, type HintLevel, type TutorHint } from '../diagnosis/types';

export type ServiceMode = 'mock' | 'live';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  provider: 'email' | 'google' | 'github';
}

export interface AuthService {
  getSession(): Promise<AuthUser | null>;
  signInWithEmail(email: string, password: string): Promise<AuthUser>;
  signUpWithEmail(displayName: string, email: string, password: string): Promise<AuthUser>;
  signInWithOAuth(provider: 'google' | 'github'): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;
}

export interface CourseService {
  listCourses(): Promise<CourseDefinition[]>;
  getCourse(courseId: string): Promise<CourseDefinition | null>;
  markLessonComplete(lessonId: string): Promise<string[]>;
}

export interface LearnerProgressSnapshot {
  isSampleData: true;
  totalLearningTime: string;
  streakDays: number;
  completedLabs: number;
  totalLabs: number;
  completionPct: number;
  conceptMastery: Array<{ concept: string; mastery: number; target: number }>;
}

export interface ProgressService {
  getProgress(): Promise<LearnerProgressSnapshot>;
}

export interface SavedCircuitRecord {
  id: string;
  title: string;
  labId?: string;
  qasm: string;
  numQubits: number;
  savedAt: string;
}

export interface LabAttemptRecord {
  id: string;
  labId: string;
  qasm: string;
  finding: DiagnosisFinding;
  createdAt: string;
}

export interface LabService {
  listLabs(): Promise<LabDefinition[]>;
  saveCircuit(input: Omit<SavedCircuitRecord, 'id' | 'savedAt'>): Promise<SavedCircuitRecord>;
  listSavedCircuits(): Promise<SavedCircuitRecord[]>;
  recordAttempt(input: Omit<LabAttemptRecord, 'id' | 'createdAt'>): Promise<LabAttemptRecord>;
  listAttempts(labId?: string): Promise<LabAttemptRecord[]>;
}

export interface ChallengeService {
  listChallenges(): Promise<ChallengeDefinition[]>;
  getChallenge(id: string): Promise<ChallengeDefinition | null>;
  createChallenge(challenge: ChallengeDefinition): Promise<ChallengeDefinition>;
}

export interface TutorQuizQuestion {
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

export interface TutorService {
  explainConcept(concept: string): Promise<string>;
  hintFromDiagnosis(
    finding: DiagnosisFinding,
    maxLevel: HintLevel,
    labId?: string,
  ): Promise<TutorHint[]>;
  generateQuiz(topic: string): Promise<TutorQuizQuestion>;
  summarizeAttempt(finding: DiagnosisFinding): Promise<string>;
}

export interface GradingResult {
  passed: boolean;
  fidelity: number;
  summary: string;
  executionMode: 'mock-sandbox' | 'live-qiskit-sandbox';
}

export interface GradingService {
  /** Evaluates OpenQASM 3 text only; must never deserialize untrusted QPY payloads. */
  gradeCircuit(labId: string, qasmSource: string): Promise<GradingResult>;
}

export interface StorageService {
  uploadAvatar(fileName: string, contentType: string): Promise<{ publicUrl: string }>;
  exportQasmFile(circuitTitle: string, qasmSource: string): Promise<{ downloadName: string }>;
}

export interface InAppNotification {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationService {
  listNotifications(): Promise<InAppNotification[]>;
  markRead(id: string): Promise<void>;
  enqueueDigestEmail(email: string): Promise<{ queued: boolean; provider: 'resend-stub' | 'resend' }>;
}

export interface AnalyticsService {
  track(eventName: string, properties?: Record<string, string | number | boolean>): void;
}

export interface ErrorService {
  captureException(error: unknown, context?: Record<string, string>): void;
}

export interface QBridgeServices {
  mode: ServiceMode;
  auth: AuthService;
  courses: CourseService;
  progress: ProgressService;
  labs: LabService;
  challenges: ChallengeService;
  tutor: TutorService;
  grading: GradingService;
  storage: StorageService;
  notifications: NotificationService;
  analytics: AnalyticsService;
  errors: ErrorService;
}
