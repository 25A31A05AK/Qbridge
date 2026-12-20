import { extractAmplitudes } from '../engine/statevector';
import { type SliceSnapshot } from '../engine/types';
import {
  type DiagnosisFinding,
  type HintLevel,
  type LabDiagnosisContext,
  type TutorHint,
} from './types';

const DEFAULT_REVIEW_LINK = {
  label: 'Review Superposition & Entanglement',
  to: '/courses/superposition-entanglement',
};

function formatQubitList(qubits: number[]): string {
  if (qubits.length === 0) return 'the active register';
  return qubits.map((q) => `q[${q}]`).join(', ');
}

/**
 * Generates a constrained 3-level Socratic hint ladder from a deterministic diagnosis.
 * GUARDRAIL: Never outputs corrected OpenQASM, Qiskit code, or gate sequences.
 */
export function buildHintLadder(
  finding: DiagnosisFinding,
  context?: LabDiagnosisContext,
): TutorHint[] {
  const reviewLink = context?.reviewLink ?? DEFAULT_REVIEW_LINK;
  const sliceLabel =
    finding.firstDivergingSlice !== null ? `Slice ${finding.firstDivergingSlice}` : 'the final slice';
  const qubitLabel = formatQubitList(finding.affectedQubits);

  switch (finding.bugClass) {
    case 'match':
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'Your statevector already matches the target trajectory up to global phase. Can you predict what happens if you measure now?',
        },
        {
          level: 2,
          label: 'Slice & Qubit Check',
          content:
            'Compare the Bloch vectors and phase wheels across your slices to confirm why global phase cancels in probabilities.',
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Explore how relative phase drives interference while global phase remains physically unobservable.',
          reviewLink,
        },
      ];

    case 'wrong_or_missing_phase':
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'Measurement probabilities look right, yet the quantum state failed verification. What property of an amplitude is invisible in probabilities alone?',
        },
        {
          level: 2,
          label: 'Slice & Qubit Pointer',
          content: `Inspect the Phase Wheels and Amplitudes tab at ${sliceLabel} for ${qubitLabel}. Notice the sign or angle difference between basis states.`,
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Relative phase determines whether amplitudes reinforce or cancel under subsequent interference operations, whereas global phase affects every basis state equally.',
          reviewLink,
        },
      ];

    case 'endianness_mismatch':
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'All the right amplitude magnitudes and phases appear in your statevector, just on swapped basis labels. Which wire represents the least-significant bit?',
        },
        {
          level: 2,
          label: 'Slice & Qubit Pointer',
          content: `Look at ${sliceLabel} across ${qubitLabel}. In little-endian ket notation, the rightmost bit belongs to the lowest-indexed wire.`,
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Qiskit and OpenQASM order basis labels as |q_n...q_1 q_0⟩, and multi-qubit transforms such as QFT require matching wire order at the boundary.',
          reviewLink,
        },
      ];

    case 'ancilla_not_uncomputed':
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'Check the Bloch Spheres tab at the end of the run: is every auxiliary qubit pointing cleanly to the sphere surface, or did one shrink inward?',
        },
        {
          level: 2,
          label: 'Slice & Qubit Pointer',
          content: `Examine ${qubitLabel} starting at ${sliceLabel}. Residual entanglement with the ancilla prevents the query register from interfering cleanly.`,
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Phase-kickback algorithms rely on keeping the target ancilla in an eigenstate (or uncomputing temporary work qubits) so data and ancilla factor into a product state.',
          reviewLink,
        },
      ];

    case 'wrong_rotation_angle':
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'Your state lives on the expected basis states, but the probability split is off. What controls how far a qubit vector tilts on the Bloch sphere?',
        },
        {
          level: 2,
          label: 'Slice & Qubit Pointer',
          content: `Step to ${sliceLabel} and watch the Bloch vector trajectory for ${qubitLabel}. Compare its polar or azimuthal angle against the intended target state.`,
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Single-qubit rotation angles map directly to Bloch sphere latitude and longitude (with half-angle scaling in unitary matrices).',
          reviewLink,
        },
      ];

    case 'missing_diffusion_step':
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'Look at the Phase Wheels right after the oracle: the marked state has a flipped sign, yet all outcomes still have equal probability. Why has measurement not noticed yet?',
        },
        {
          level: 2,
          label: 'Slice & Qubit Pointer',
          content: `Pause at ${sliceLabel} and inspect the probabilities across ${qubitLabel}. A phase flip alone cannot change |amplitude|² without a subsequent interference stage.`,
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Amplitude amplification pairs phase marking (oracle) with inversion about the mean (diffusion) so the marked state grows while unmarked states cancel.',
          reviewLink,
        },
      ];

    case 'qubit_count_mismatch':
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'Compare the number of wires declared in your circuit header against the problem specification.',
        },
        {
          level: 2,
          label: 'Slice & Qubit Pointer',
          content:
            'Check the qubit register declaration at the top of the OpenQASM file before stepping through operations.',
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Each quantum algorithm allocates dedicated data and ancilla wires; mismatched register widths alter the statevector dimension 2ⁿ.',
          reviewLink,
        },
      ];

    default:
      return [
        {
          level: 1,
          label: 'Guiding Question',
          content:
            'Step slice by slice from the initial state and note the exact moment your amplitudes or Bloch vectors stop matching what the algorithm requires.',
        },
        {
          level: 2,
          label: 'Slice & Qubit Pointer',
          content: `Inspect ${sliceLabel} on ${qubitLabel} across both the Amplitudes and Bloch Spheres tabs.`,
        },
        {
          level: 3,
          label: 'Concept Review',
          content:
            'Use Predict-then-Observe on the diverging slice to isolate whether a gate, target wire, or phase assumption caused the shift.',
          reviewLink,
        },
      ];
  }
}

export function getHintUpToLevel(
  finding: DiagnosisFinding,
  maxLevel: HintLevel,
  context?: LabDiagnosisContext,
): TutorHint[] {
  return buildHintLadder(finding, context).filter((h) => h.level <= maxLevel);
}

export interface SocraticTutorContext {
  labTitle?: string;
  labGoal?: string;
  finding: DiagnosisFinding | null;
  activeSlice: SliceSnapshot | null;
  numQubits: number;
  diagnosisContext?: LabDiagnosisContext;
}

export interface SocraticTutorReply {
  answer: string;
  followUpQuestion: string;
  reviewLink?: { label: string; to: string };
}

/**
 * Deterministic Socratic AI Tutor responder driven by live statevector telemetry.
 * GUARDRAIL: Never outputs corrected OpenQASM, Qiskit code, or gate sequences.
 */
export function askSocraticTutor(
  rawQuestion: string,
  ctx: SocraticTutorContext,
): SocraticTutorReply {
  const q = rawQuestion.trim().toLowerCase();
  const { finding, activeSlice, numQubits, diagnosisContext } = ctx;
  const reviewLink = diagnosisContext?.reviewLink ?? DEFAULT_REVIEW_LINK;
  const hints = finding ? buildHintLadder(finding, diagnosisContext) : [];

  // Guardrail against direct answer/code requests
  if (
    /give me (the )?(answer|code|solution|gates|fix)|show (the )?(solution|answer|corrected)|just fix/i.test(
      q,
    )
  ) {
    return {
      answer:
        'I cannot reveal the corrected circuit or gate sequence directly—my job is to help you spot the divergence yourself.',
      followUpQuestion:
        hints[1]?.content ??
        'Step to the diverging slice and check whether probabilities, phase angles, or Bloch lengths differ from your expectation.',
      reviewLink,
    };
  }

  // Questions about Bloch sphere shrinking or entanglement
  if (/bloch|shrink|purity|entangl|mixed/i.test(q)) {
    const entangledQubits =
      activeSlice?.bloch.filter((b) => b.isEntangled).map((b) => `q[${b.qubit}]`) ?? [];
    if (entangledQubits.length > 0) {
      return {
        answer: `At Slice ${activeSlice?.sliceIndex ?? 0}, ${entangledQubits.join(', ')} show reduced Bloch vector length below 1.00. When a qubit is entangled with another wire, tracing out its partner leaves a mixed state inside the sphere rather than a pure point on the surface.`,
        followUpQuestion:
          finding?.bugClass === 'ancilla_not_uncomputed'
            ? 'For this algorithm, should the ancilla remain entangled at the end, or stay in a separable eigenstate?'
            : 'Check whether this entanglement is intentional (like a Bell pair) or an unwanted leftover correlation.',
        reviewLink,
      };
    }
    return {
      answer:
        'Right now every qubit at this slice has Bloch vector length 1.00 (a pure separable state on the sphere surface). When two-qubit operations correlate wires, individual Bloch vectors shrink toward the center.',
      followUpQuestion:
        'Step forward through a two-qubit entangling slice and watch how purity changes from 1.00 toward 0.50.',
      reviewLink,
    };
  }

  // Questions about current slice state
  if (/this slice|current slice|happening|amplitudes|probabilit/i.test(q)) {
    if (!activeSlice || numQubits <= 0) {
      return {
        answer:
          'Load a lab or add gates to the circuit canvas to inspect live basis amplitudes and Bloch vectors at each slice.',
        followUpQuestion: 'Which algorithm would you like to step through first?',
        reviewLink,
      };
    }
    const significant =
      numQubits <= 6
        ? extractAmplitudes(activeSlice.statevector, numQubits)
            .filter((a) => a.probability > 0.005)
            .slice(0, 4)
            .map(
              (a) =>
                `${a.ket} (${(a.probability * 100).toFixed(0)}%, ∠ ${a.phaseDeg.toFixed(0)}°)`,
            )
            .join(', ')
        : `${numQubits}-qubit state evolved`;
    return {
      answer: `Slice ${activeSlice.sliceIndex} (${activeSlice.label}) currently puts weight on: ${significant || 'zero amplitudes'}. Notice both the probability percentages and the phase angles in parentheses.`,
      followUpQuestion:
        'Compare the phase angles across those basis states—will they reinforce or cancel on the next gate?',
      reviewLink,
    };
  }

  // Questions about relative vs global phase
  if (/phase|sign|angle|kickback|global/i.test(q)) {
    return {
      answer:
        'Global phase rotates every basis amplitude by the same angle and never affects measurement or interference. Relative phase changes the angle difference between basis states (such as |00⟩ vs |11⟩), which flips how later Hadamard or controlled gates interfere.',
      followUpQuestion:
        hints[0]?.content ??
        'Open the Phase Wheels tab to check whether two basis states have identical magnitudes but opposite phase arrows.',
      reviewLink,
    };
  }

  // Questions about why the circuit failed / general help
  if (finding) {
    if (finding.bugClass === 'match') {
      return {
        answer: `Great work! Your circuit in ${ctx.labTitle ?? 'this lab'} already matches the reference trajectory at ${(finding.finalFidelity * 100).toFixed(1)}% fidelity (modulo global phase).`,
        followUpQuestion:
          'Try stepping back to Slice 0 with Predict-then-Observe turned ON to test your intuition before each gate.',
        reviewLink,
      };
    }
    return {
      answer: `${finding.title}: ${finding.summary} (First divergence at Slice ${finding.firstDivergingSlice ?? 0}, affecting ${formatQubitList(finding.affectedQubits)}).`,
      followUpQuestion:
        hints[0]?.content ??
        'Jump to the first diverging slice and compare Amplitudes against Bloch Spheres.',
      reviewLink,
    };
  }

  return {
    answer:
      'In custom scratchpad mode you can inspect amplitudes, phase wheels, and 3D Bloch spheres at every slice. To unlock automated bug classification, choose one of the 5 authored labs in the Library.',
    followUpQuestion:
      'Try loading a Broken variant from the Lab Library and ask me why its trajectory diverged!',
    reviewLink,
  };
}
