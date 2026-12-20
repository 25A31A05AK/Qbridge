import { type SimulationResult } from '../engine/types';
import { type CircuitIR } from '../ir/types';
import {
  bitReverseStatevector,
  compareTrajectories,
  findAffectedQubits,
  probabilityL1Distance,
  stateFidelity,
} from './comparator';
import { type DiagnosisFinding, type LabDiagnosisContext } from './types';

function sameProbabilitySupport(pA: Float64Array, pB: Float64Array): boolean {
  if (pA.length !== pB.length) return false;
  for (let i = 0; i < pA.length; i += 1) {
    const aNonZero = pA[i] > 1e-4;
    const bNonZero = pB[i] > 1e-4;
    if (aNonZero !== bNonZero) return false;
  }
  return true;
}

function detectRotationMismatch(
  referenceCircuit: CircuitIR,
  learnerCircuit: CircuitIR,
): { qubit: number; gate: string; refAngle: number; learnerAngle: number } | null {
  const refRotations = referenceCircuit.ops.filter((op) => op.angle !== undefined);
  const learnerRotations = learnerCircuit.ops.filter((op) => op.angle !== undefined);

  for (const lOp of learnerRotations) {
    const matchingRef = refRotations.find(
      (rOp) =>
        rOp.gate === lOp.gate &&
        rOp.qubits.length === lOp.qubits.length &&
        rOp.qubits.every((q, idx) => q === lOp.qubits[idx]),
    );
    if (
      matchingRef &&
      matchingRef.angle !== undefined &&
      lOp.angle !== undefined &&
      Math.abs(matchingRef.angle - lOp.angle) > 1e-3
    ) {
      return {
        qubit: lOp.qubits[0],
        gate: lOp.gate.toUpperCase(),
        refAngle: matchingRef.angle,
        learnerAngle: lOp.angle,
      };
    }
  }
  return null;
}

export function diagnoseCircuit(
  learnerCircuit: CircuitIR,
  learnerSim: SimulationResult,
  referenceCircuit: CircuitIR,
  referenceSim: SimulationResult,
  context?: LabDiagnosisContext,
): DiagnosisFinding {
  if (learnerSim.numQubits !== referenceSim.numQubits) {
    return {
      bugClass: 'qubit_count_mismatch',
      severity: 'error',
      title: 'Qubit register size mismatch',
      summary: `Circuit uses ${learnerSim.numQubits} qubit(s), whereas the reference lab expects ${referenceSim.numQubits}.`,
      firstDivergingSlice: 0,
      affectedQubits: [],
      finalFidelity: 0,
      firstSliceFidelity: 0,
      probabilityDistance: 2,
      details: [
        `Expected ${referenceSim.numQubits} qubits; found ${learnerSim.numQubits}.`,
      ],
    };
  }

  const cmp = compareTrajectories(referenceSim.slices, learnerSim.slices);
  if (cmp.firstDivergingSlice === null || cmp.finalFidelity >= 0.999) {
    return {
      bugClass: 'match',
      severity: 'ok',
      title: 'Trajectory matches reference state',
      summary:
        'Your circuit produces the target quantum state up to an unobservable global phase.',
      firstDivergingSlice: null,
      affectedQubits: [],
      finalFidelity: cmp.finalFidelity,
      firstSliceFidelity: 1,
      probabilityDistance: cmp.finalProbabilityDistance,
      details: [
        `Final state fidelity: ${(cmp.finalFidelity * 100).toFixed(2)}%`,
        'Global phase differences do not affect measurement probabilities or relative interference.',
      ],
    };
  }

  const refFinal = referenceSim.slices[referenceSim.slices.length - 1];
  const learnerFinal = learnerSim.slices[learnerSim.slices.length - 1];
  const divergeIdx = cmp.firstDivergingSlice;
  const refAtSlice =
    referenceSim.slices[Math.min(divergeIdx, referenceSim.slices.length - 1)];
  const learnerAtSlice =
    learnerSim.slices[Math.min(divergeIdx, learnerSim.slices.length - 1)];

  const fallbackQubits = [
    ...refAtSlice.ops.flatMap((op) => op.qubits),
    ...learnerAtSlice.ops.flatMap((op) => op.qubits),
  ];
  const affectedQubits = findAffectedQubits(
    refAtSlice.bloch,
    learnerAtSlice.bloch,
    fallbackQubits,
  );

  // 1. Endianness / qubit-order mismatch (bit-reversed state matches reference)
  if (learnerSim.numQubits >= 2) {
    const reversedFinal = bitReverseStatevector(
      learnerFinal.statevector,
      learnerSim.numQubits,
    );
    const reversedFinalFidelity = stateFidelity(refFinal.statevector, reversedFinal);
    if (reversedFinalFidelity >= 0.995) {
      return {
        bugClass: 'endianness_mismatch',
        severity: 'error',
        title: 'Qubit-order / endianness mismatch',
        summary:
          'Your final statevector equals the bit-reversed reference state. Little-endian Qiskit ordering places q[0] as the least-significant bit.',
        firstDivergingSlice: divergeIdx,
        affectedQubits:
          affectedQubits.length > 0
            ? affectedQubits
            : Array.from({ length: learnerSim.numQubits }, (_, i) => i),
        finalFidelity: cmp.finalFidelity,
        firstSliceFidelity: cmp.firstSliceFidelity,
        probabilityDistance: cmp.finalProbabilityDistance,
        details: [
          `Unreversed fidelity: ${(cmp.finalFidelity * 100).toFixed(1)}%`,
          `Bit-reversed fidelity: ${(reversedFinalFidelity * 100).toFixed(1)}%`,
          `First divergence observed at Slice ${divergeIdx}.`,
        ],
      };
    }
  }

  // 2. Missing diffusion step (Grover oracle ran, but amplification did not follow)
  if (context?.category === 'grover') {
    const dim = 1 << learnerSim.numQubits;
    const uniform = new Float64Array(dim).fill(1 / dim);
    const distToUniform = probabilityL1Distance(learnerFinal.probabilities, uniform);
    const refMaxProb = Math.max(...refFinal.probabilities);
    const oracleSliceIdx = context.oracleSliceIndex;
    const oracleMatches =
      oracleSliceIdx !== undefined &&
      learnerSim.slices[oracleSliceIdx] !== undefined &&
      referenceSim.slices[oracleSliceIdx] !== undefined &&
      stateFidelity(
        referenceSim.slices[oracleSliceIdx].statevector,
        learnerSim.slices[oracleSliceIdx].statevector,
      ) >= 0.99;

    if ((oracleMatches || distToUniform < 0.08) && refMaxProb > 0.7) {
      return {
        bugClass: 'missing_diffusion_step',
        severity: 'error',
        title: 'Missing diffusion (amplitude amplification) step',
        summary:
          'The oracle marks the target state with a phase flip, but probabilities remain nearly uniform because inversion-about-the-mean interference never runs.',
        firstDivergingSlice: divergeIdx,
        affectedQubits: Array.from({ length: learnerSim.numQubits }, (_, i) => i),
        finalFidelity: cmp.finalFidelity,
        firstSliceFidelity: cmp.firstSliceFidelity,
        probabilityDistance: cmp.finalProbabilityDistance,
        details: [
          `Distance from uniform distribution: ${distToUniform.toFixed(3)} (target state not amplified).`,
          `Reference peak probability: ${(refMaxProb * 100).toFixed(1)}%.`,
          `First divergence observed at Slice ${divergeIdx}.`,
        ],
      };
    }
  }

  // 3. Ancilla left entangled (not uncomputed or wrongly prepared)
  const ancillaCandidates =
    context?.ancillaQubits ??
    (context?.category === 'grover'
      ? []
      : refFinal.bloch
          .filter((b, q) => !b.isEntangled && learnerFinal.bloch[q]?.isEntangled)
          .map((b) => b.qubit));

  const entangledAncillas = ancillaCandidates.filter((q) => {
    const r = refFinal.bloch[q];
    const l = learnerFinal.bloch[q];
    return r && l && !r.isEntangled && l.isEntangled;
  });

  if (entangledAncillas.length > 0) {
    return {
      bugClass: 'ancilla_not_uncomputed',
      severity: 'error',
      title: 'Ancilla qubit left entangled',
      summary: `Qubit(s) ${entangledAncillas.map((q) => `q[${q}]`).join(', ')} remain entangled with the main register at the end of the circuit instead of returning to a separable product state.`,
      firstDivergingSlice: divergeIdx,
      affectedQubits: Array.from(new Set([...entangledAncillas, ...affectedQubits])).sort(
        (a, b) => a - b,
      ),
      finalFidelity: cmp.finalFidelity,
      firstSliceFidelity: cmp.firstSliceFidelity,
      probabilityDistance: cmp.finalProbabilityDistance,
      details: [
        ...entangledAncillas.map(
          (q) =>
            `q[${q}] Bloch vector length shrank to ${learnerFinal.bloch[q].length.toFixed(2)} (purity ${learnerFinal.bloch[q].purity.toFixed(2)}).`,
        ),
        `First divergence observed at Slice ${divergeIdx}.`,
      ],
    };
  }

  // 4. Wrong or missing phase gate (probabilities match, relative phase diverges)
  const sliceProbDist = probabilityL1Distance(
    refAtSlice.probabilities,
    learnerAtSlice.probabilities,
  );
  if (
    (cmp.finalProbabilityDistance < 0.02 || sliceProbDist < 0.02) &&
    cmp.finalFidelity < 0.995
  ) {
    return {
      bugClass: 'wrong_or_missing_phase',
      severity: 'error',
      title: 'Wrong or missing relative phase',
      summary:
        'Computational-basis probabilities match the reference trajectory, but relative phase angles between basis states diverge — changing interference behavior.',
      firstDivergingSlice: divergeIdx,
      affectedQubits,
      finalFidelity: cmp.finalFidelity,
      firstSliceFidelity: cmp.firstSliceFidelity,
      probabilityDistance: cmp.finalProbabilityDistance,
      details: [
        `Final probability L1 difference: ${cmp.finalProbabilityDistance.toFixed(4)} (probabilities match).`,
        `State fidelity: ${(cmp.finalFidelity * 100).toFixed(1)}% (relative phase mismatch).`,
        `First divergence observed at Slice ${divergeIdx}.`,
      ],
    };
  }

  // 5. Wrong rotation angle
  const rotMismatch = detectRotationMismatch(referenceCircuit, learnerCircuit);
  if (
    rotMismatch ||
    sameProbabilitySupport(refFinal.probabilities, learnerFinal.probabilities)
  ) {
    const rotQubits = rotMismatch
      ? Array.from(new Set([rotMismatch.qubit, ...affectedQubits])).sort((a, b) => a - b)
      : affectedQubits;
    return {
      bugClass: 'wrong_rotation_angle',
      severity: 'error',
      title: 'Wrong rotation angle',
      summary: rotMismatch
        ? `Parameterized ${rotMismatch.gate} rotation on q[${rotMismatch.qubit}] rotates to ${((rotMismatch.learnerAngle * 180) / Math.PI).toFixed(1)}° instead of the reference angle.`
        : 'State amplitudes occupy the expected basis subspace, but their weights indicate an incorrect rotation angle.',
      firstDivergingSlice: divergeIdx,
      affectedQubits: rotQubits,
      finalFidelity: cmp.finalFidelity,
      firstSliceFidelity: cmp.firstSliceFidelity,
      probabilityDistance: cmp.finalProbabilityDistance,
      details: [
        `First divergence observed at Slice ${divergeIdx}.`,
        `Final state fidelity: ${(cmp.finalFidelity * 100).toFixed(1)}%.`,
      ],
    };
  }

  // 6. General divergence fallback
  return {
    bugClass: 'general_divergence',
    severity: 'error',
    title: 'Circuit state diverges from reference',
    summary: `The circuit trajectory diverges from the reference state at Slice ${divergeIdx}.`,
    firstDivergingSlice: divergeIdx,
    affectedQubits,
    finalFidelity: cmp.finalFidelity,
    firstSliceFidelity: cmp.firstSliceFidelity,
    probabilityDistance: cmp.finalProbabilityDistance,
    details: [
      `Slice ${divergeIdx} fidelity: ${(cmp.firstSliceFidelity * 100).toFixed(1)}%`,
      `Final state fidelity: ${(cmp.finalFidelity * 100).toFixed(1)}%`,
    ],
  };
}
