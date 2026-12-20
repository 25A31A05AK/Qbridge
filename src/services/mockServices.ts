import { loadAllChallenges, saveCustomChallenge, type ChallengeDefinition } from '../data/challenges';
import { SAMPLE_COURSES } from '../data/courses';
import { getCompiledReferenceLab, LAB_DEFINITIONS } from '../data/labs';
import { SAMPLE_PROGRESS_DATA } from '../data/progress';
import { diagnoseCircuit } from '../diagnosis/classifier';
import { getHintUpToLevel } from '../diagnosis/tutor';
import { type DiagnosisFinding, type HintLevel, type TutorHint } from '../diagnosis/types';
import { simulateSync } from '../engine/statevector';
import { parseQasm } from '../ir/qasmParser';
import { toggleLessonCompleted } from '../lib/learnerStorage';
import { generateSecureId } from '../lib/secureRandom';
import { assertSafeOpenQasmInput } from './qpyGuard';
import {
  type AnalyticsService,
  type AuthService,
  type AuthUser,
  type ChallengeService,
  type CourseService,
  type ErrorService,
  type GradingResult,
  type GradingService,
  type InAppNotification,
  type LabAttemptRecord,
  type LabService,
  type NotificationService,
  type ProgressService,
  type QBridgeServices,
  type SavedCircuitRecord,
  type StorageService,
  type TutorQuizQuestion,
  type TutorService,
} from './types';

class MockAuthService implements AuthService {
  private currentUser: AuthUser | null = null;

  async getSession(): Promise<AuthUser | null> {
    return this.currentUser;
  }

  async signInWithEmail(email: string, _password: string): Promise<AuthUser> {
    void _password;
    this.currentUser = {
      id: 'mock-user-1',
      email,
      displayName: email.split('@')[0] || 'Sample Learner',
      provider: 'email',
    };
    return this.currentUser;
  }

  async signUpWithEmail(
    displayName: string,
    email: string,
    _password: string,
  ): Promise<AuthUser> {
    void _password;
    this.currentUser = {
      id: 'mock-user-1',
      email,
      displayName,
      provider: 'email',
    };
    return this.currentUser;
  }

  async signInWithOAuth(provider: 'google' | 'github'): Promise<AuthUser> {
    this.currentUser = {
      id: `mock-${provider}-1`,
      email: 'sample-learner@qbridge.dev',
      displayName: `Sample Learner (${provider})`,
      provider,
    };
    return this.currentUser;
  }

  async sendPasswordReset(_email: string): Promise<void> {
    void _email;
  }

  async signOut(): Promise<void> {
    this.currentUser = null;
  }
}

class MockCourseService implements CourseService {
  async listCourses() {
    return SAMPLE_COURSES;
  }

  async getCourse(courseId: string) {
    return SAMPLE_COURSES.find((c) => c.id === courseId) ?? null;
  }

  async markLessonComplete(lessonId: string) {
    return toggleLessonCompleted(lessonId);
  }
}

class MockProgressService implements ProgressService {
  async getProgress() {
    return {
      isSampleData: true as const,
      totalLearningTime: SAMPLE_PROGRESS_DATA.totalLearningTime,
      streakDays: SAMPLE_PROGRESS_DATA.streakDays,
      completedLabs: SAMPLE_PROGRESS_DATA.completedLabs,
      totalLabs: SAMPLE_PROGRESS_DATA.totalLabs,
      completionPct: SAMPLE_PROGRESS_DATA.completionPct,
      conceptMastery: SAMPLE_PROGRESS_DATA.conceptMastery,
    };
  }
}

class MockLabService implements LabService {
  private saved: SavedCircuitRecord[] = [];
  private attempts: LabAttemptRecord[] = [];

  async listLabs() {
    return LAB_DEFINITIONS;
  }

  async saveCircuit(
    input: Omit<SavedCircuitRecord, 'id' | 'savedAt'>,
  ): Promise<SavedCircuitRecord> {
    const record: SavedCircuitRecord = {
      ...input,
      id: generateSecureId('circuit', 16),
      savedAt: new Date().toISOString(),
    };
    this.saved = [record, ...this.saved];
    return record;
  }

  async listSavedCircuits(): Promise<SavedCircuitRecord[]> {
    return this.saved;
  }

  async recordAttempt(
    input: Omit<LabAttemptRecord, 'id' | 'createdAt'>,
  ): Promise<LabAttemptRecord> {
    const record: LabAttemptRecord = {
      ...input,
      id: generateSecureId('attempt', 16),
      createdAt: new Date().toISOString(),
    };
    this.attempts = [record, ...this.attempts];
    return record;
  }

  async listAttempts(labId?: string): Promise<LabAttemptRecord[]> {
    return labId ? this.attempts.filter((a) => a.labId === labId) : this.attempts;
  }
}

class MockChallengeService implements ChallengeService {
  async listChallenges(): Promise<ChallengeDefinition[]> {
    return loadAllChallenges();
  }

  async getChallenge(id: string): Promise<ChallengeDefinition | null> {
    return loadAllChallenges().find((c) => c.id === id) ?? null;
  }

  async createChallenge(challenge: ChallengeDefinition): Promise<ChallengeDefinition> {
    saveCustomChallenge(challenge);
    return challenge;
  }
}

class MockTutorService implements TutorService {
  async explainConcept(concept: string): Promise<string> {
    const key = concept.toLowerCase();
    if (key.includes('phase')) {
      return 'Relative phase changes how amplitudes interfere under later gates, even when single-basis probabilities look identical.';
    }
    if (key.includes('entangle') || key.includes('ancilla')) {
      return 'Entangled qubits share joint correlations; tracing out one partner leaves a mixed reduced state whose Bloch vector shrinks inside the sphere.';
    }
    return `Inspect how ${concept} transforms both amplitude magnitudes and phase angles across circuit slices.`;
  }

  async hintFromDiagnosis(
    finding: DiagnosisFinding,
    maxLevel: HintLevel,
    labId?: string,
  ): Promise<TutorHint[]> {
    const lab = labId ? LAB_DEFINITIONS.find((l) => l.id === labId) : undefined;
    return getHintUpToLevel(finding, maxLevel, lab?.diagnosisContext);
  }

  async generateQuiz(topic: string): Promise<TutorQuizQuestion> {
    return {
      question: `In ${topic}, what happens to measurement probabilities when you apply a Z gate to |+⟩?`,
      choices: [
        'Both |0⟩ and |1⟩ stay at 50%, while relative phase flips by 180°',
        '|1⟩ jumps to 100% immediately',
        'The qubit becomes maximally entangled with itself',
      ],
      correctIndex: 0,
      explanation:
        'Z flips the phase of |1⟩ from +1 to −1, changing |+⟩ into |−⟩ without altering computational-basis probabilities.',
    };
  }

  async summarizeAttempt(finding: DiagnosisFinding): Promise<string> {
    if (finding.bugClass === 'match') {
      return 'Trajectory matches the reference state up to unobservable global phase.';
    }
    return `${finding.title} (${(finding.finalFidelity * 100).toFixed(1)}% fidelity). Focus on Slice ${finding.firstDivergingSlice ?? 0}.`;
  }
}

class MockGradingService implements GradingService {
  async gradeCircuit(labId: string, qasmSource: string): Promise<GradingResult> {
    assertSafeOpenQasmInput(qasmSource);

    const compiled = getCompiledReferenceLab(labId);
    if (!compiled) {
      return {
        passed: false,
        fidelity: 0,
        summary: `Unknown lab "${labId}".`,
        executionMode: 'mock-sandbox',
      };
    }

    const parsed = parseQasm(qasmSource);
    if (!parsed.ok) {
      return {
        passed: false,
        fidelity: 0,
        summary: `OpenQASM parse error: ${parsed.errors[0]?.message ?? 'Invalid circuit'}`,
        executionMode: 'mock-sandbox',
      };
    }

    const sim = simulateSync(parsed.circuit);
    const finding = diagnoseCircuit(
      parsed.circuit,
      sim,
      compiled.referenceCircuit,
      compiled.referenceSim,
      compiled.lab.diagnosisContext,
    );

    return {
      passed: finding.bugClass === 'match',
      fidelity: finding.finalFidelity,
      summary: finding.summary,
      executionMode: 'mock-sandbox',
    };
  }
}

class MockStorageService implements StorageService {
  async uploadAvatar(fileName: string): Promise<{ publicUrl: string }> {
    return { publicUrl: `/mock-storage/avatars/${encodeURIComponent(fileName)}` };
  }

  async exportQasmFile(circuitTitle: string): Promise<{ downloadName: string }> {
    const slug = circuitTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'circuit';
    return { downloadName: `${slug}.qasm` };
  }
}

class MockNotificationService implements NotificationService {
  private items: InAppNotification[] = [
    {
      id: 'notif-1',
      title: 'Sample Notification',
      body: 'Try diagnosing the Broken variant of Grover 2q in the Quantum Lab.',
      read: false,
      createdAt: 'Sample',
    },
  ];

  async listNotifications() {
    return this.items;
  }

  async markRead(id: string) {
    this.items = this.items.map((n) => (n.id === id ? { ...n, read: true } : n));
  }

  async enqueueDigestEmail(_email: string) {
    void _email;
    return { queued: true, provider: 'resend-stub' as const };
  }
}

class MockAnalyticsService implements AnalyticsService {
  track(_eventName: string, _properties?: Record<string, string | number | boolean>): void {
    void _eventName;
    void _properties;
  }
}

class MockErrorService implements ErrorService {
  captureException(_error: unknown, _context?: Record<string, string>): void {
    void _error;
    void _context;
  }
}

export function createMockServices(): QBridgeServices {
  return {
    mode: 'mock',
    auth: new MockAuthService(),
    courses: new MockCourseService(),
    progress: new MockProgressService(),
    labs: new MockLabService(),
    challenges: new MockChallengeService(),
    tutor: new MockTutorService(),
    grading: new MockGradingService(),
    storage: new MockStorageService(),
    notifications: new MockNotificationService(),
    analytics: new MockAnalyticsService(),
    errors: new MockErrorService(),
  };
}
