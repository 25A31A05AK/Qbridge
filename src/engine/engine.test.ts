import { describe, expect, it } from 'vitest';
import { getCompiledReferenceLab } from '../data/labs';
import { parseQasm } from '../ir/qasmParser';
import { type GateName } from '../ir/types';
import { getSingleQubitMatrix } from './gates';
import { LocalSimulatorEngine } from './simulator';
import { extractAmplitudes, simulateSync } from './statevector';

describe('Quantum gate matrices', () => {
  const unitaries: Array<{ gate: GateName; angle?: number }> = [
    { gate: 'h' },
    { gate: 'x' },
    { gate: 'y' },
    { gate: 'z' },
    { gate: 's' },
    { gate: 't' },
    { gate: 'rx', angle: Math.PI / 3 },
    { gate: 'ry', angle: (2 * Math.PI) / 5 },
    { gate: 'rz', angle: -Math.PI / 4 },
    { gate: 'p', angle: Math.PI / 7 },
  ];

  it.each(unitaries)('$gate matrix satisfies U† U = I', ({ gate, angle }) => {
    const m = getSingleQubitMatrix(gate, angle);
    expect(m).not.toBeNull();
    if (!m) return;

    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 2; c += 1) {
        let sumRe = 0;
        let sumIm = 0;
        for (let k = 0; k < 2; k += 1) {
          // conj(m[k][r]) * m[k][c]
          const a = m[k][r];
          const b = m[k][c];
          sumRe += a.re * b.re + a.im * b.im;
          sumIm += a.re * b.im - a.im * b.re;
        }
        expect(sumRe).toBeCloseTo(r === c ? 1 : 0, 10);
        expect(sumIm).toBeCloseTo(0, 10);
      }
    }
  });
});

describe('Statevector simulator algorithms', () => {
  it('simulates Bell state |Φ+⟩ with maximal entanglement and zero Bloch length', () => {
    const parsed = parseQasm(`
      OPENQASM 3.0;
      qubit[2] q;
      h q[0];
      cx q[0], q[1];
    `);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const sim = simulateSync(parsed.circuit);
    const finalSlice = sim.slices[sim.slices.length - 1];
    expect(finalSlice.probabilities[0]).toBeCloseTo(0.5, 10);
    expect(finalSlice.probabilities[1]).toBeCloseTo(0, 10);
    expect(finalSlice.probabilities[2]).toBeCloseTo(0, 10);
    expect(finalSlice.probabilities[3]).toBeCloseTo(0.5, 10);

    for (const bloch of finalSlice.bloch) {
      expect(bloch.length).toBeCloseTo(0, 10);
      expect(bloch.purity).toBeCloseTo(0.5, 10);
      expect(bloch.isEntangled).toBe(true);
    }
  });

  it('simulates Deutsch-Jozsa balanced oracle with separable |−⟩ ancilla', () => {
    const compiled = getCompiledReferenceLab('deutsch-jozsa');
    expect(compiled).not.toBeNull();
    if (!compiled) return;

    const finalSlice =
      compiled.referenceSim.slices[compiled.referenceSim.slices.length - 1];
    // q[0] = |1>, q[1] = |-> => |10> (idx 1) and |11> (idx 3) each prob 0.5
    expect(finalSlice.probabilities[0]).toBeCloseTo(0, 10);
    expect(finalSlice.probabilities[1]).toBeCloseTo(0.5, 10);
    expect(finalSlice.probabilities[2]).toBeCloseTo(0, 10);
    expect(finalSlice.probabilities[3]).toBeCloseTo(0.5, 10);

    // q[0] is |1> (z = -1), q[1] is |-> (x = -1), both separable
    expect(finalSlice.bloch[0].z).toBeCloseTo(-1, 10);
    expect(finalSlice.bloch[0].isEntangled).toBe(false);
    expect(finalSlice.bloch[1].x).toBeCloseTo(-1, 10);
    expect(finalSlice.bloch[1].isEntangled).toBe(false);
  });

  it("simulates Grover's 2-qubit search amplifying |11⟩ to 100%", () => {
    const compiled = getCompiledReferenceLab('grover-2q');
    expect(compiled).not.toBeNull();
    if (!compiled) return;

    const finalSlice =
      compiled.referenceSim.slices[compiled.referenceSim.slices.length - 1];
    expect(finalSlice.probabilities[3]).toBeCloseTo(1, 10);
    expect(finalSlice.probabilities[0]).toBeCloseTo(0, 10);
    expect(finalSlice.probabilities[1]).toBeCloseTo(0, 10);
    expect(finalSlice.probabilities[2]).toBeCloseTo(0, 10);
  });

  it('simulates 3-qubit QFT on |001⟩ matching analytical Fourier phases', () => {
    const compiled = getCompiledReferenceLab('qft-3q');
    expect(compiled).not.toBeNull();
    if (!compiled) return;

    const finalSlice =
      compiled.referenceSim.slices[compiled.referenceSim.slices.length - 1];
    const amps = extractAmplitudes(finalSlice.statevector, 3);
    const invSqrt8 = 1 / Math.sqrt(8);

    for (let k = 0; k < 8; k += 1) {
      const expectedAngle = (2 * Math.PI * k) / 8;
      expect(amps[k].magnitude).toBeCloseTo(invSqrt8, 8);
      expect(amps[k].re).toBeCloseTo(invSqrt8 * Math.cos(expectedAngle), 8);
      expect(amps[k].im).toBeCloseTo(invSqrt8 * Math.sin(expectedAngle), 8);
    }
  });

  it('simulates coherent Quantum Teleportation transferring RY(π/3)|0⟩ to q[2]', () => {
    const compiled = getCompiledReferenceLab('teleportation');
    expect(compiled).not.toBeNull();
    if (!compiled) return;

    const finalSlice =
      compiled.referenceSim.slices[compiled.referenceSim.slices.length - 1];
    const bobBloch = finalSlice.bloch[2];
    expect(bobBloch.x).toBeCloseTo(Math.sin(Math.PI / 3), 8);
    expect(bobBloch.y).toBeCloseTo(0, 8);
    expect(bobBloch.z).toBeCloseTo(Math.cos(Math.PI / 3), 8);
    expect(bobBloch.isEntangled).toBe(false);
  });

  it('supports up to 12 qubits via LocalSimulatorEngine and rejects 13 qubits', async () => {
    const parsed12 = parseQasm('OPENQASM 3.0;\nqubit[12] q;\nh q[0];\ncx q[0], q[11];');
    expect(parsed12.ok).toBe(true);
    if (!parsed12.ok) return;

    const engine = new LocalSimulatorEngine();
    const res = await engine.simulate(parsed12.circuit);
    expect(res.numQubits).toBe(12);
    const finalProbs = res.slices[res.slices.length - 1].probabilities;
    expect(finalProbs[0]).toBeCloseTo(0.5, 10);
    expect(finalProbs[(1 << 11) | 1]).toBeCloseTo(0.5, 10);

    expect(() =>
      simulateSync({
        numQubits: 13,
        numBits: 0,
        qubitRegister: 'q',
        bitRegister: 'c',
        ops: [],
      }),
    ).toThrow(/12/);
  });
});
