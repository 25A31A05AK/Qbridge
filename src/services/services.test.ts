import { describe, expect, it, vi } from 'vitest';
import { LAB_DEFINITIONS } from '../data/labs';
import { getCompiledReferenceLab } from '../data/labs';
import { diagnoseCircuit } from '../diagnosis/classifier';
import { simulateSync } from '../engine/statevector';
import { parseQasm } from '../ir/qasmParser';
import { getLessonNote, saveLessonNote } from '../lib/learnerStorage';
import { getServices, resolveServiceMode } from './index';
import * as supabaseModule from '../lib/supabase';
import {
  deleteProject,
  fetchProfile,
  isValidUuid,
  requireOwnedUserId,
  sanitizeAvatarUrl,
} from './supabaseDataService';

describe('Services layer (mock & live boundary)', () => {
  it('defaults to mock service mode', () => {
    expect(resolveServiceMode()).toBe('mock');
    const services = getServices('mock');
    expect(services.mode).toBe('mock');
  });

  it('TutorService provides non-spoiling hints from diagnosis', async () => {
    const services = getServices('mock');
    const compiled = getCompiledReferenceLab('bell-state')!;
    const broken = parseQasm(LAB_DEFINITIONS[0].brokenQasm);
    expect(broken.ok).toBe(true);
    if (!broken.ok) return;

    const finding = diagnoseCircuit(
      broken.circuit,
      simulateSync(broken.circuit),
      compiled.referenceCircuit,
      compiled.referenceSim,
      compiled.lab.diagnosisContext,
    );
    const hints = await services.tutor.hintFromDiagnosis(finding, 3, 'bell-state');
    expect(hints).toHaveLength(3);
    for (const h of hints) {
      expect(h.content).not.toMatch(/OPENQASM\s+3/i);
      expect(h.content).not.toMatch(/QuantumCircuit/i);
    }
  });

  it('GradingService grades valid OpenQASM 3 and rejects QPY binary payloads', async () => {
    const services = getServices('mock');
    const passRes = await services.grading.gradeCircuit(
      'bell-state',
      LAB_DEFINITIONS[0].referenceQasm,
    );
    expect(passRes.passed).toBe(true);
    expect(passRes.fidelity).toBeCloseTo(1, 8);

    await expect(
      services.grading.gradeCircuit('bell-state', 'QISKIT\x00\x01binary-qpy'),
    ).rejects.toThrow(/QPY/i);
  });

  it('LabService saves circuits and records attempts in mock mode', async () => {
    const services = getServices('mock');
    const saved = await services.labs.saveCircuit({
      title: 'Test Bell',
      labId: 'bell-state',
      qasm: LAB_DEFINITIONS[0].referenceQasm,
      numQubits: 2,
    });
    expect(saved.title).toBe('Test Bell');
    const list = await services.labs.listSavedCircuits();
    expect(list.length).toBeGreaterThanOrEqual(1);
  });

  it('enforces strict user ownership and blocks cross-user IDOR requests', async () => {
    const spy = vi.spyOn(supabaseModule, 'requireSupabaseClient').mockReturnValue({
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: '11111111-1111-4111-8111-111111111111',
              email_confirmed_at: '2026-12-19T00:00:00Z',
            },
          },
          error: null,
        }),
      },
    } as unknown as ReturnType<typeof supabaseModule.requireSupabaseClient>);

    try {
      await expect(
        requireOwnedUserId('22222222-2222-4222-8222-222222222222'),
      ).rejects.toThrow(/ownership/i);

      await expect(
        fetchProfile('22222222-2222-4222-8222-222222222222'),
      ).rejects.toThrow(/ownership/i);

      await expect(
        deleteProject('11111111-1111-4111-8111-111111111111', 'not-a-uuid'),
      ).rejects.toThrow(/Invalid project/i);

      expect(
        await requireOwnedUserId('11111111-1111-4111-8111-111111111111'),
      ).toBe('11111111-1111-4111-8111-111111111111');
    } finally {
      spy.mockRestore();
    }
  });

  it('rejects unauthenticated or unverified sessions in requireOwnedUserId', async () => {
    const spy = vi.spyOn(supabaseModule, 'requireSupabaseClient').mockReturnValue({
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: '11111111-1111-4111-8111-111111111111',
              email_confirmed_at: null,
            },
          },
          error: null,
        }),
      },
    } as unknown as ReturnType<typeof supabaseModule.requireSupabaseClient>);

    try {
      await expect(requireOwnedUserId()).rejects.toThrow(/verify your email/i);
    } finally {
      spy.mockRestore();
    }
  });

  it('validates UUIDs, safe avatar URLs, and per-user lesson note isolation', () => {
    expect(isValidUuid('11111111-1111-4111-8111-111111111111')).toBe(true);
    expect(isValidUuid('../admin')).toBe(false);

    expect(sanitizeAvatarUrl('https://example.com/avatar.png')).toBe(
      'https://example.com/avatar.png',
    );
    expect(() => sanitizeAvatarUrl('javascript:alert(1)')).toThrow();
    expect(() => sanitizeAvatarUrl('data:text/html,<script>')).toThrow();

    saveLessonNote('lesson-1', 'Alice secret note', 'user-a');
    saveLessonNote('lesson-1', 'Bob secret note', 'user-b');
    expect(getLessonNote('lesson-1', 'user-a')).toBe('Alice secret note');
    expect(getLessonNote('lesson-1', 'user-b')).toBe('Bob secret note');
  });
});
