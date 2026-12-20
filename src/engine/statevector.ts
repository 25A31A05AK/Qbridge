import { MAX_QUBITS, type CircuitIR, type CircuitOp } from '../ir/types';
import { groupCircuitSlices } from '../ir/qasmParser';
import { getSingleQubitMatrix, type Matrix2x2 } from './gates';
import {
  type BasisAmplitude,
  type QubitBlochState,
  type SimulationOptions,
  type SimulationResult,
  type SliceSnapshot,
} from './types';

export function formatKet(index: number, numQubits: number): string {
  if (numQubits <= 0) return '|⟩';
  let bits = '';
  for (let q = numQubits - 1; q >= 0; q -= 1) {
    bits += (index >> q) & 1 ? '1' : '0';
  }
  return `|${bits}⟩`;
}

export function extractAmplitudes(
  statevector: Float64Array,
  numQubits: number,
): BasisAmplitude[] {
  const dim = 1 << numQubits;
  const list: BasisAmplitude[] = new Array(dim);
  for (let i = 0; i < dim; i += 1) {
    const re = statevector[2 * i];
    const im = statevector[2 * i + 1];
    const prob = re * re + im * im;
    const mag = Math.sqrt(prob);
    const phaseRad = mag > 1e-9 ? Math.atan2(im, re) : 0;
    const phaseDeg = (phaseRad * 180) / Math.PI;
    list[i] = {
      index: i,
      ket: formatKet(i, numQubits),
      re,
      im,
      magnitude: mag,
      probability: prob,
      phaseRad,
      phaseDeg,
    };
  }
  return list;
}

export function computeProbabilities(statevector: Float64Array): Float64Array {
  const dim = statevector.length >>> 1;
  const probs = new Float64Array(dim);
  for (let i = 0; i < dim; i += 1) {
    const re = statevector[2 * i];
    const im = statevector[2 * i + 1];
    probs[i] = re * re + im * im;
  }
  return probs;
}

export function computeBlochVectors(
  statevector: Float64Array,
  numQubits: number,
): QubitBlochState[] {
  const dim = 1 << numQubits;
  const result: QubitBlochState[] = [];

  for (let q = 0; q < numQubits; q += 1) {
    const step = 1 << q;
    let rho00 = 0;
    let rho11 = 0;
    let rho01Re = 0;
    let rho01Im = 0;

    for (let base = 0; base < dim; base += step << 1) {
      for (let offset = 0; offset < step; offset += 1) {
        const i0 = base + offset;
        const i1 = i0 + step;
        const a0Re = statevector[2 * i0];
        const a0Im = statevector[2 * i0 + 1];
        const a1Re = statevector[2 * i1];
        const a1Im = statevector[2 * i1 + 1];

        rho00 += a0Re * a0Re + a0Im * a0Im;
        rho11 += a1Re * a1Re + a1Im * a1Im;
        // a0 * conj(a1) = (a0Re + i a0Im)(a1Re - i a1Im)
        rho01Re += a0Re * a1Re + a0Im * a1Im;
        rho01Im += a0Im * a1Re - a0Re * a1Im;
      }
    }

    const x = clampZero(2 * rho01Re);
    const y = clampZero(-2 * rho01Im);
    const z = clampZero(rho00 - rho11);
    const length = Math.min(1, Math.sqrt(x * x + y * y + z * z));
    const purity = Math.min(1, 0.5 * (1 + length * length));
    const isEntangled = numQubits > 1 && length < 0.995;

    result.push({
      qubit: q,
      x,
      y,
      z,
      length,
      purity,
      isEntangled,
    });
  }

  return result;
}

function clampZero(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

function applySingleQubitMatrix(
  sv: Float64Array,
  numQubits: number,
  target: number,
  m: Matrix2x2,
): void {
  const dim = 1 << numQubits;
  const step = 1 << target;
  const u00Re = m[0][0].re;
  const u00Im = m[0][0].im;
  const u01Re = m[0][1].re;
  const u01Im = m[0][1].im;
  const u10Re = m[1][0].re;
  const u10Im = m[1][0].im;
  const u11Re = m[1][1].re;
  const u11Im = m[1][1].im;

  for (let base = 0; base < dim; base += step << 1) {
    for (let offset = 0; offset < step; offset += 1) {
      const i0 = (base + offset) << 1;
      const i1 = (base + offset + step) << 1;
      const a0Re = sv[i0];
      const a0Im = sv[i0 + 1];
      const a1Re = sv[i1];
      const a1Im = sv[i1 + 1];

      sv[i0] = u00Re * a0Re - u00Im * a0Im + (u01Re * a1Re - u01Im * a1Im);
      sv[i0 + 1] = u00Re * a0Im + u00Im * a0Re + (u01Re * a1Im + u01Im * a1Re);
      sv[i1] = u10Re * a0Re - u10Im * a0Im + (u11Re * a1Re - u11Im * a1Im);
      sv[i1 + 1] = u10Re * a0Im + u10Im * a0Re + (u11Re * a1Im + u11Im * a1Re);
    }
  }
}

function applyCX(sv: Float64Array, numQubits: number, ctrl: number, tgt: number): void {
  const dim = 1 << numQubits;
  const ctrlMask = 1 << ctrl;
  const tgtMask = 1 << tgt;
  for (let i = 0; i < dim; i += 1) {
    if ((i & ctrlMask) !== 0 && (i & tgtMask) === 0) {
      const j = i | tgtMask;
      const i2 = i << 1;
      const j2 = j << 1;
      const tmpRe = sv[i2];
      const tmpIm = sv[i2 + 1];
      sv[i2] = sv[j2];
      sv[i2 + 1] = sv[j2 + 1];
      sv[j2] = tmpRe;
      sv[j2 + 1] = tmpIm;
    }
  }
}

function applyCZ(sv: Float64Array, numQubits: number, c1: number, c2: number): void {
  const dim = 1 << numQubits;
  const mask = (1 << c1) | (1 << c2);
  for (let i = 0; i < dim; i += 1) {
    if ((i & mask) === mask) {
      const i2 = i << 1;
      sv[i2] = -sv[i2];
      sv[i2 + 1] = -sv[i2 + 1];
    }
  }
}

function applySwap(sv: Float64Array, numQubits: number, a: number, b: number): void {
  const dim = 1 << numQubits;
  const maskA = 1 << a;
  const maskB = 1 << b;
  for (let i = 0; i < dim; i += 1) {
    if ((i & maskA) !== 0 && (i & maskB) === 0) {
      const j = (i ^ maskA) | maskB;
      const i2 = i << 1;
      const j2 = j << 1;
      const tmpRe = sv[i2];
      const tmpIm = sv[i2 + 1];
      sv[i2] = sv[j2];
      sv[i2 + 1] = sv[j2 + 1];
      sv[j2] = tmpRe;
      sv[j2 + 1] = tmpIm;
    }
  }
}

function applyCCX(
  sv: Float64Array,
  numQubits: number,
  c1: number,
  c2: number,
  tgt: number,
): void {
  const dim = 1 << numQubits;
  const ctrlMask = (1 << c1) | (1 << c2);
  const tgtMask = 1 << tgt;
  for (let i = 0; i < dim; i += 1) {
    if ((i & ctrlMask) === ctrlMask && (i & tgtMask) === 0) {
      const j = i | tgtMask;
      const i2 = i << 1;
      const j2 = j << 1;
      const tmpRe = sv[i2];
      const tmpIm = sv[i2 + 1];
      sv[i2] = sv[j2];
      sv[i2 + 1] = sv[j2 + 1];
      sv[j2] = tmpRe;
      sv[j2 + 1] = tmpIm;
    }
  }
}

function applyOp(sv: Float64Array, numQubits: number, op: CircuitOp): void {
  if (op.gate === 'barrier' || op.gate === 'measure') return;
  if (op.gate === 'cx') {
    applyCX(sv, numQubits, op.qubits[0], op.qubits[1]);
    return;
  }
  if (op.gate === 'cz') {
    applyCZ(sv, numQubits, op.qubits[0], op.qubits[1]);
    return;
  }
  if (op.gate === 'swap') {
    applySwap(sv, numQubits, op.qubits[0], op.qubits[1]);
    return;
  }
  if (op.gate === 'ccx') {
    applyCCX(sv, numQubits, op.qubits[0], op.qubits[1], op.qubits[2]);
    return;
  }
  const mat = getSingleQubitMatrix(op.gate, op.angle);
  if (mat) {
    applySingleQubitMatrix(sv, numQubits, op.qubits[0], mat);
  }
}

function formatSliceLabel(ops: CircuitOp[]): string {
  const labels = ops.map((op) => {
    if (op.gate === 'barrier') return 'Barrier';
    if (op.gate === 'measure') return `M q[${op.qubits[0]}]`;
    return `${op.gate.toUpperCase()} ${op.qubits.map((q) => `q[${q}]`).join(',')}`;
  });
  return labels.join(' · ');
}

export function simulateSync(
  circuit: CircuitIR,
  options: SimulationOptions = {},
): SimulationResult {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const numQubits = circuit.numQubits;

  if (numQubits < 0 || numQubits > MAX_QUBITS) {
    throw new Error(
      `Circuit qubit count (${numQubits}) must be between 0 and ${MAX_QUBITS}.`,
    );
  }

  const dim = 1 << numQubits;
  const sv = new Float64Array(dim * 2);
  sv[0] = 1; // |0...0>

  const slices: SliceSnapshot[] = [];
  const measuredBits: Record<number, number> = {};

  if (options.includeInitial !== false) {
    slices.push({
      sliceIndex: 0,
      label: numQubits > 0 ? `Initial ${formatKet(0, numQubits)}` : 'Empty circuit',
      ops: [],
      statevector: sv.slice(),
      probabilities: computeProbabilities(sv),
      bloch: computeBlochVectors(sv, numQubits),
      measuredBits: { ...measuredBits },
    });
  }

  const grouped = groupCircuitSlices(circuit);
  for (let i = 0; i < grouped.length; i += 1) {
    const slice = grouped[i];
    for (const op of slice.ops) {
      applyOp(sv, numQubits, op);
      if (op.gate === 'measure') {
        measuredBits[op.qubits[0]] = op.cbit ?? op.qubits[0];
      }
    }

    slices.push({
      sliceIndex: i + 1,
      label: formatSliceLabel(slice.ops),
      ops: slice.ops,
      statevector: sv.slice(),
      probabilities: computeProbabilities(sv),
      bloch: computeBlochVectors(sv, numQubits),
      measuredBits: { ...measuredBits },
    });
  }

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    numQubits,
    numBits: circuit.numBits,
    slices,
    durationMs: Math.max(0, end - start),
  };
}
