import { type QubitBlochState, type SliceSnapshot } from '../engine/types';

/** Global-phase-invariant pure-state fidelity |<a|b>|^2 in [0, 1]. */
export function stateFidelity(svA: Float64Array, svB: Float64Array): number {
  if (svA.length !== svB.length) return 0;
  let innerRe = 0;
  let innerIm = 0;
  const dim = svA.length >>> 1;
  for (let i = 0; i < dim; i += 1) {
    const aRe = svA[2 * i];
    const aIm = svA[2 * i + 1];
    const bRe = svB[2 * i];
    const bIm = svB[2 * i + 1];
    // conj(a) * b = (aRe - i aIm)(bRe + i bIm)
    innerRe += aRe * bRe + aIm * bIm;
    innerIm += aRe * bIm - aIm * bRe;
  }
  return Math.min(1, innerRe * innerRe + innerIm * innerIm);
}

/** L1 distance between two probability distributions in [0, 2]. */
export function probabilityL1Distance(pA: Float64Array, pB: Float64Array): number {
  if (pA.length !== pB.length) return 2;
  let sum = 0;
  for (let i = 0; i < pA.length; i += 1) {
    sum += Math.abs(pA[i] - pB[i]);
  }
  return sum;
}

export function bitReverseIndex(index: number, numQubits: number): number {
  let rev = 0;
  for (let b = 0; b < numQubits; b += 1) {
    if ((index >> b) & 1) {
      rev |= 1 << (numQubits - 1 - b);
    }
  }
  return rev;
}

export function bitReverseStatevector(sv: Float64Array, numQubits: number): Float64Array {
  const dim = 1 << numQubits;
  const out = new Float64Array(sv.length);
  for (let i = 0; i < dim; i += 1) {
    const j = bitReverseIndex(i, numQubits);
    out[2 * j] = sv[2 * i];
    out[2 * j + 1] = sv[2 * i + 1];
  }
  return out;
}

export function findAffectedQubits(
  refBloch: QubitBlochState[],
  learnerBloch: QubitBlochState[],
  fallbackOpsQubits: number[] = [],
): number[] {
  const affected: number[] = [];
  const count = Math.min(refBloch.length, learnerBloch.length);
  for (let q = 0; q < count; q += 1) {
    const r = refBloch[q];
    const l = learnerBloch[q];
    const dist = Math.hypot(r.x - l.x, r.y - l.y, r.z - l.z);
    if (dist > 0.03 || r.isEntangled !== l.isEntangled) {
      affected.push(q);
    }
  }
  if (affected.length > 0) return affected;
  if (fallbackOpsQubits.length > 0) {
    return Array.from(new Set(fallbackOpsQubits)).sort((a, b) => a - b);
  }
  return [];
}

export interface SliceComparison {
  firstDivergingSlice: number | null;
  firstSliceFidelity: number;
  finalFidelity: number;
  finalProbabilityDistance: number;
}

export function compareTrajectories(
  refSlices: SliceSnapshot[],
  learnerSlices: SliceSnapshot[],
): SliceComparison {
  if (refSlices.length === 0 || learnerSlices.length === 0) {
    return {
      firstDivergingSlice: 0,
      firstSliceFidelity: 0,
      finalFidelity: 0,
      finalProbabilityDistance: 2,
    };
  }

  const refFinal = refSlices[refSlices.length - 1];
  const learnerFinal = learnerSlices[learnerSlices.length - 1];
  const finalFidelity = stateFidelity(refFinal.statevector, learnerFinal.statevector);
  const finalProbabilityDistance = probabilityL1Distance(
    refFinal.probabilities,
    learnerFinal.probabilities,
  );

  if (finalFidelity >= 0.999) {
    return {
      firstDivergingSlice: null,
      firstSliceFidelity: 1,
      finalFidelity,
      finalProbabilityDistance,
    };
  }

  const minLen = Math.min(refSlices.length, learnerSlices.length);
  for (let i = 0; i < minLen; i += 1) {
    const f = stateFidelity(refSlices[i].statevector, learnerSlices[i].statevector);
    if (f < 0.999) {
      return {
        firstDivergingSlice: i,
        firstSliceFidelity: f,
        finalFidelity,
        finalProbabilityDistance,
      };
    }
  }

  // Common prefix matches, so divergence happens right after the shorter trajectory ends
  const divergeAt = minLen;
  const refAt = refSlices[Math.min(divergeAt, refSlices.length - 1)];
  const learnerAt = learnerSlices[Math.min(divergeAt, learnerSlices.length - 1)];
  return {
    firstDivergingSlice: divergeAt,
    firstSliceFidelity: stateFidelity(refAt.statevector, learnerAt.statevector),
    finalFidelity,
    finalProbabilityDistance,
  };
}
