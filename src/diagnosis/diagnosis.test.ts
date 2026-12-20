import { describe, expect, it } from 'vitest';
import { getCompiledReferenceLab, LAB_DEFINITIONS } from '../data/labs';
import { simulateSync } from '../engine/statevector';
import { parseQasm } from '../ir/qasmParser';
import { diagnoseCircuit } from './classifier';
import { askSocraticTutor, buildHintLadder } from './tutor';
import { type BugClass } from './types';

function runDiagnosisOnQasm(labId: string, qasm: string) {
  const compiled = getCompiledReferenceLab(labId);
  if (!compiled) throw new Error(`Unknown lab ${labId}`);
  const parsed = parseQasm(qasm);
  if (!parsed.ok) throw new Error(`Invalid test QASM: ${parsed.errors[0]?.message}`);
  const sim = simulateSync(parsed.circuit);
  return {
    compiled,
    finding: diagnoseCircuit(
      parsed.circuit,
      sim,
      compiled.referenceCircuit,
      compiled.referenceSim,
      compiled.lab.diagnosisContext,
    ),
  };
}

describe('Deterministic trajectory diagnosis & Socratic tutor', () => {
  it('returns "match" for exact reference circuits and ignores unobservable global phase', () => {
    const compiled = getCompiledReferenceLab('bell-state')!;
    const globalPhaseBell = `
      OPENQASM 3.0;
      qubit[2] q;
      bit[2] c;
      h q[0];
      z q[0];
      cx q[0], q[1];
      // Apply global phase e^{i pi/4} via RZ(pi/2) on |0> + X RZ(pi/2) X -> wait: P(pi/2) then X P(pi/2) X = e^{i pi/2} I
      p(pi/2) q[0];
      x q[0];
      p(pi/2) q[0];
      x q[0];
    `;
    const { finding } = runDiagnosisOnQasm('bell-state', globalPhaseBell);
    expect(finding.bugClass).toBe('match');
    expect(finding.severity).toBe('ok');
    expect(finding.finalFidelity).toBeCloseTo(1, 8);
    expect(compiled.lab.id).toBe('bell-state');
  });

  const expectedBrokenCases: Array<{ labId: string; expectedBug: BugClass }> = [
    { labId: 'bell-state', expectedBug: 'wrong_or_missing_phase' },
    { labId: 'deutsch-jozsa', expectedBug: 'ancilla_not_uncomputed' },
    { labId: 'grover-2q', expectedBug: 'missing_diffusion_step' },
    { labId: 'qft-3q', expectedBug: 'endianness_mismatch' },
    { labId: 'teleportation', expectedBug: 'wrong_rotation_angle' },
  ];

  it.each(expectedBrokenCases)(
    'detects "$expectedBug" on broken variant of "$labId"',
    ({ labId, expectedBug }) => {
      const lab = LAB_DEFINITIONS.find((l) => l.id === labId)!;
      const { finding } = runDiagnosisOnQasm(labId, lab.brokenQasm);
      expect(finding.bugClass).toBe(expectedBug);
      expect(finding.severity).toBe('error');
      expect(finding.firstDivergingSlice).not.toBeNull();
      expect(finding.affectedQubits.length).toBeGreaterThan(0);
    },
  );

  it('produces a 3-level hint ladder and never leaks corrected OpenQASM or Qiskit code', () => {
    for (const lab of LAB_DEFINITIONS) {
      const { compiled, finding } = runDiagnosisOnQasm(lab.id, lab.brokenQasm);
      const hints = buildHintLadder(finding, compiled.lab.diagnosisContext);
      expect(hints).toHaveLength(3);
      expect(hints.map((h) => h.level)).toEqual([1, 2, 3]);
      expect(hints[2].reviewLink).toBeDefined();

      for (const hint of hints) {
        expect(hint.content).not.toMatch(/OPENQASM\s+3/i);
        expect(hint.content).not.toMatch(/qubit\[/i);
        expect(hint.content).not.toMatch(/QuantumCircuit/i);
        expect(hint.content).not.toMatch(/qc\./i);
        expect(hint.content).not.toMatch(/;\s*$/m);
        expect(hint.content).not.toMatch(/\b(h|x|y|z|s|t|p|cx|cz|ccx|rx|ry|rz|swap)\s+q\[/i);
      }
    }
  });

  it('Socratic AI Tutor answers questions contextually and refuses direct spoiler requests', () => {
    const { compiled, finding } = runDiagnosisOnQasm(
      'deutsch-jozsa',
      LAB_DEFINITIONS.find((l) => l.id === 'deutsch-jozsa')!.brokenQasm,
    );
    const brokenParsed = parseQasm(
      LAB_DEFINITIONS.find((l) => l.id === 'deutsch-jozsa')!.brokenQasm,
    );
    expect(brokenParsed.ok).toBe(true);
    if (!brokenParsed.ok) return;
    const sim = simulateSync(brokenParsed.circuit);
    const lastSlice = sim.slices[sim.slices.length - 1];

    const blochReply = askSocraticTutor('Why is the Bloch sphere shrinking?', {
      labTitle: compiled.lab.title,
      labGoal: compiled.lab.goal,
      finding,
      activeSlice: lastSlice,
      numQubits: 2,
      diagnosisContext: compiled.lab.diagnosisContext,
    });
    expect(blochReply.answer).toMatch(/entangled|mixed/i);
    expect(blochReply.answer).not.toMatch(/QuantumCircuit|OPENQASM\s+3/i);

    const spoilerReply = askSocraticTutor('Just give me the answer code', {
      labTitle: compiled.lab.title,
      labGoal: compiled.lab.goal,
      finding,
      activeSlice: lastSlice,
      numQubits: 2,
      diagnosisContext: compiled.lab.diagnosisContext,
    });
    expect(spoilerReply.answer).toMatch(/cannot reveal/i);
    expect(spoilerReply.answer).not.toMatch(/\b(h|x|y|z|cx)\s+q\[/i);
  });
});
