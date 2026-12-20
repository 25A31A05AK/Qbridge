import { describe, expect, it } from 'vitest';
import { LAB_DEFINITIONS } from '../data/labs';
import { stateFidelity } from '../diagnosis/comparator';
import { simulateSync } from '../engine/statevector';
import { evaluateAngleExpr, parseQasm } from './qasmParser';
import { serializeQasm } from './qasmSerializer';
import { generateQiskitCode } from './qiskitGenerator';

describe('OpenQASM 3 subset parser, serializer & Qiskit generator', () => {
  it('evaluates safe arithmetic angle expressions', () => {
    expect(evaluateAngleExpr('pi/2')).toBeCloseTo(Math.PI / 2, 10);
    expect(evaluateAngleExpr('-3*pi/4')).toBeCloseTo((-3 * Math.PI) / 4, 10);
    expect(evaluateAngleExpr('(pi + pi/2) / 3')).toBeCloseTo(Math.PI / 2, 10);
    expect(evaluateAngleExpr('1 / 0')).toBeNull();
    expect(evaluateAngleExpr('unknownVar')).toBeNull();
  });

  it.each(LAB_DEFINITIONS)(
    'round-trips lab "$id" through serializeQasm -> parseQasm with identical final state',
    (lab) => {
      const first = parseQasm(lab.referenceQasm);
      expect(first.ok).toBe(true);
      if (!first.ok) return;

      const serialized = serializeQasm(first.circuit);
      const second = parseQasm(serialized);
      expect(second.ok).toBe(true);
      if (!second.ok) return;

      const sim1 = simulateSync(first.circuit);
      const sim2 = simulateSync(second.circuit);
      const sv1 = sim1.slices[sim1.slices.length - 1].statevector;
      const sv2 = sim2.slices[sim2.slices.length - 1].statevector;
      expect(stateFidelity(sv1, sv2)).toBeCloseTo(1, 10);
    },
  );

  it('rejects unsupported loops, classical control, unknown gates, and >12 qubits cleanly', () => {
    const loopRes = parseQasm('OPENQASM 3.0;\nqubit[2] q;\nfor int i in [0:1] { h q[i]; }');
    expect(loopRes.ok).toBe(false);
    if (!loopRes.ok) {
      expect(loopRes.errors[0].code).toBe('UNSUPPORTED_CONSTRUCT');
    }

    const ifRes = parseQasm('OPENQASM 3.0;\nqubit[1] q;\nbit[1] c;\nif (c[0] == 1) { x q[0]; }');
    expect(ifRes.ok).toBe(false);
    if (!ifRes.ok) {
      expect(ifRes.errors[0].code).toBe('UNSUPPORTED_CONSTRUCT');
    }

    const unknownGateRes = parseQasm('OPENQASM 3.0;\nqubit[2] q;\nu3(0.1,0.2,0.3) q[0];');
    expect(unknownGateRes.ok).toBe(false);
    if (!unknownGateRes.ok) {
      expect(unknownGateRes.errors[0].code).toBe('UNKNOWN_GATE');
    }

    const dupQubitRes = parseQasm('OPENQASM 3.0;\nqubit[2] q;\ncx q[0], q[0];');
    expect(dupQubitRes.ok).toBe(false);
    if (!dupQubitRes.ok) {
      expect(dupQubitRes.errors[0].code).toBe('DUPLICATE_QUBIT');
    }

    const tooLargeRes = parseQasm('OPENQASM 3.0;\nqubit[13] q;\nh q[0];');
    expect(tooLargeRes.ok).toBe(false);
    if (!tooLargeRes.ok) {
      expect(tooLargeRes.errors[0].code).toBe('CIRCUIT_TOO_LARGE');
      expect(tooLargeRes.detectedQubits).toBe(13);
    }
  });

  it('generates read-only Qiskit Python code', () => {
    const parsed = parseQasm(`
      OPENQASM 3.0;
      qubit[2] q;
      bit[2] c;
      ry(pi/3) q[0];
      cx q[0], q[1];
      measure q[0] -> c[0];
    `);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const py = generateQiskitCode(parsed.circuit);
    expect(py).toContain('from qiskit import QuantumCircuit');
    expect(py).toContain('import math');
    expect(py).toContain('qc = QuantumCircuit(2, 2)');
    expect(py).toContain('qc.ry(math.pi/3, 0)');
    expect(py).toContain('qc.cx(0, 1)');
    expect(py).toContain('qc.measure(0, 0)');
  });
});
