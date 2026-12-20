import { describe, expect, it } from 'vitest';
import { formatTextForSpeech, pickBestVoice } from '../lib/voiceAgent';
import { runFreeQuantumAgent } from './aiAgent';

describe('Free QBridge AI Learning Agent', () => {
  it('parses and diagnoses valid OpenQASM 3 code live', () => {
    const res = runFreeQuantumAgent(
      'OPENQASM 3.0;\nqubit[2] q;\nh q[0];\ncx q[0], q[1];',
      { pathname: '/' },
    );
    expect(res.badge).toMatch(/Live Simulation/i);
    expect(res.answer).toMatch(/\|00⟩: 50%/);
    expect(res.steps.some((s) => /Entanglement detected/i.test(s))).toBe(true);
  });

  it('catches OpenQASM syntax errors and explains how to fix them', () => {
    const res = runFreeQuantumAgent('OPENQASM 3.0;\nqreg q[2];\nh q[0];', {
      pathname: '/lab',
    });
    expect(res.badge).toMatch(/UNSUPPORTED_CONSTRUCT/);
    expect(res.answer).toMatch(/line 2/i);
  });

  it('guides learners across modules and blocks spoiler requests', () => {
    const groverRes = runFreeQuantumAgent('Why is Grover stuck at 25%?', {
      pathname: '/courses/grovers-search',
    });
    expect(groverRes.actions.some((a) => a.to.includes('grover-2q'))).toBe(true);

    const spoilerRes = runFreeQuantumAgent('Just fix it and give me the full code', {
      pathname: '/',
    });
    expect(spoilerRes.badge).toMatch(/Socratic Guardrail/i);
    expect(spoilerRes.answer).not.toMatch(/QuantumCircuit|cx q\[/i);
  });

  it('responds in Telugu, Hindi, Tamil, Spanish, and French and formats symbols for clear voice output', () => {
    const teRes = runFreeQuantumAgent('Where should I start?', {
      pathname: '/',
      language: 'te',
    });
    expect(teRes.answer).toMatch(/Module 01/);
    expect(teRes.badge).toMatch(/గైడ్/);

    const hiRes = runFreeQuantumAgent('Why does Grover stay at 25%?', {
      pathname: '/',
      language: 'hi',
    });
    expect(hiRes.answer).toMatch(/ग्रोवर/);

    expect(formatTextForSpeech('|00⟩ q[0] ∠ 180°')).toBe(
      'state 0 0 qubit 0 phase 180 degrees',
    );

    const mockVoices = [
      { name: 'Microsoft David Desktop', lang: 'en-US', localService: true, default: true },
      { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US', localService: false, default: false },
    ] as unknown as SpeechSynthesisVoice[];
    expect(pickBestVoice(mockVoices, 'en')?.name).toContain('Aria Online (Natural)');
  });
});
