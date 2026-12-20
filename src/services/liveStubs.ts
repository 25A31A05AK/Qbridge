import { supabase } from '../lib/supabase';
import { createMockServices } from './mockServices';
import { assertSafeOpenQasmInput } from './qpyGuard';
import { type GradingService, type QBridgeServices, type TutorService } from './types';

function notConfigured(serviceName: string, envVarHint: string): never {
  throw new Error(
    `[QBridge Live Mode] ${serviceName} is not configured. Set ${envVarHint} and wire your backend endpoint before enabling VITE_SERVICE_MODE=live.`,
  );
}

async function buildAuthenticatedHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

/**
 * Live server-side Tutor proxy boundary.
 * Calls a backend /api/tutor serverless function with the caller's Bearer JWT so
 * the backend can verify user identity/quotas and LLM keys NEVER ship to the browser.
 */
class LiveTutorService implements TutorService {
  async explainConcept(concept: string) {
    const headers = await buildAuthenticatedHeaders();
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'explainConcept', concept: concept.trim().slice(0, 500) }),
    });
    if (!res.ok) notConfigured('TutorService.explainConcept', 'LLM_API_KEY (server-side)');
    const data = (await res.json()) as { text: string };
    return data.text;
  }

  async hintFromDiagnosis(
    finding: Parameters<TutorService['hintFromDiagnosis']>[0],
    maxLevel: Parameters<TutorService['hintFromDiagnosis']>[1],
    labId?: string,
  ) {
    const headers = await buildAuthenticatedHeaders();
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'hintFromDiagnosis', finding, maxLevel, labId }),
    });
    if (!res.ok) notConfigured('TutorService.hintFromDiagnosis', 'LLM_API_KEY (server-side)');
    const data = (await res.json()) as { hints: Awaited<ReturnType<TutorService['hintFromDiagnosis']>> };
    return data.hints;
  }

  async generateQuiz(topic: string) {
    const headers = await buildAuthenticatedHeaders();
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'generateQuiz', topic: topic.trim().slice(0, 200) }),
    });
    if (!res.ok) notConfigured('TutorService.generateQuiz', 'LLM_API_KEY (server-side)');
    return (await res.json()) as Awaited<ReturnType<TutorService['generateQuiz']>>;
  }

  async summarizeAttempt(finding: Parameters<TutorService['summarizeAttempt']>[0]) {
    const headers = await buildAuthenticatedHeaders();
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'summarizeAttempt', finding }),
    });
    if (!res.ok) notConfigured('TutorService.summarizeAttempt', 'LLM_API_KEY (server-side)');
    const data = (await res.json()) as { summary: string };
    return data.summary;
  }
}

/**
 * Live sandboxed Qiskit grading boundary.
 * Submits OpenQASM 3 text with the caller's Bearer JWT to a remote sandboxed runner;
 * never sends or deserializes QPY.
 */
class LiveGradingService implements GradingService {
  async gradeCircuit(labId: string, qasmSource: string) {
    const safeLabId = labId.trim();
    if (!safeLabId) {
      throw new Error('Lab ID is required for grading.');
    }
    assertSafeOpenQasmInput(qasmSource);
    const headers = await buildAuthenticatedHeaders();
    const res = await fetch('/api/grade', {
      method: 'POST',
      headers,
      body: JSON.stringify({ labId: safeLabId, qasmSource }),
    });
    if (!res.ok) notConfigured('GradingService', 'QISKIT_GRADER_URL (server-side)');
    return (await res.json()) as Awaited<ReturnType<GradingService['gradeCircuit']>>;
  }
}

/**
 * Returns live-mode adapters backed by server endpoints & Supabase stubs.
 * Extend individual adapters with @supabase/supabase-js, posthog-js, and @sentry/react when deploying live.
 */
export function createLiveStubServices(): QBridgeServices {
  const base = createMockServices();
  return {
    ...base,
    mode: 'live',
    tutor: new LiveTutorService(),
    grading: new LiveGradingService(),
  };
}
