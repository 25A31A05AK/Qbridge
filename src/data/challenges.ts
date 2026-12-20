import { type BugClass } from '../diagnosis/types';
import { LAB_DEFINITIONS } from './labs';

export type ChallengeAlgorithm =
  | 'Bell State'
  | 'Deutsch-Jozsa'
  | 'Grover'
  | 'QFT'
  | 'Teleportation';

export interface ChallengeAttempt {
  id: string;
  timestamp: string;
  fidelityPct: number;
  bugClass: BugClass;
  summary: string;
  isSample?: boolean;
}

export interface ChallengeDefinition {
  id: string;
  title: string;
  algorithm: ChallengeAlgorithm;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  baseLabId: string;
  targetBugClass: BugClass;
  visibility: 'Public' | 'Unlisted' | 'Course Cohort';
  goal: string;
  brokenQasm: string;
  sampleAttempts: ChallengeAttempt[];
  isCustom?: boolean;
}

const CUSTOM_CHALLENGES_KEY = 'qbridge_custom_challenges_v1';

export const SEED_CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'bell-minus-phase',
    title: 'Fix the Missing Bell Phase (|Φ−⟩)',
    algorithm: 'Bell State',
    difficulty: 'Beginner',
    baseLabId: 'bell-state',
    targetBugClass: 'wrong_or_missing_phase',
    visibility: 'Public',
    goal: 'This Bell circuit hits 50% |00⟩ and 50% |11⟩, yet fails |Φ−⟩ verification. Use phase wheels to locate and restore the missing relative phase.',
    brokenQasm: LAB_DEFINITIONS.find((l) => l.id === 'bell-state')!.brokenQasm,
    sampleAttempts: [
      {
        id: 'att-1',
        timestamp: 'Sample Attempt #1',
        fidelityPct: 0,
        bugClass: 'wrong_or_missing_phase',
        summary: 'Probabilities matched 50/50, but |11⟩ had 0° instead of ±180° phase.',
        isSample: true,
      },
    ],
  },
  {
    id: 'dj-entangled-ancilla',
    title: 'Untangle the Deutsch-Jozsa Ancilla',
    algorithm: 'Deutsch-Jozsa',
    difficulty: 'Intermediate',
    baseLabId: 'deutsch-jozsa',
    targetBugClass: 'ancilla_not_uncomputed',
    visibility: 'Public',
    goal: 'The balanced oracle entangles q[1] with q[0], shrinking both Bloch spheres to mixed states. Restore phase kickback so q[1] stays separable in |−⟩.',
    brokenQasm: LAB_DEFINITIONS.find((l) => l.id === 'deutsch-jozsa')!.brokenQasm,
    sampleAttempts: [
      {
        id: 'att-2',
        timestamp: 'Sample Attempt #1',
        fidelityPct: 50,
        bugClass: 'ancilla_not_uncomputed',
        summary: 'q[1] purity dropped to 0.50 after CX because ancilla was not in |−⟩.',
        isSample: true,
      },
    ],
  },
  {
    id: 'grover-no-diffusion',
    title: 'Amplify the Marked Grover State',
    algorithm: 'Grover',
    difficulty: 'Intermediate',
    baseLabId: 'grover-2q',
    targetBugClass: 'missing_diffusion_step',
    visibility: 'Public',
    goal: 'The oracle flips |11⟩’s phase to −0.50, yet every measurement outcome remains 25%. Add the missing interference stage to reach 100% on |11⟩.',
    brokenQasm: LAB_DEFINITIONS.find((l) => l.id === 'grover-2q')!.brokenQasm,
    sampleAttempts: [
      {
        id: 'att-3',
        timestamp: 'Sample Attempt #1',
        fidelityPct: 25,
        bugClass: 'missing_diffusion_step',
        summary: 'Uniform 25% probabilities remained after oracle phase marking.',
        isSample: true,
      },
    ],
  },
  {
    id: 'qft-bit-order',
    title: 'Repair Reversed 3-Qubit QFT Wires',
    algorithm: 'QFT',
    difficulty: 'Advanced',
    baseLabId: 'qft-3q',
    targetBugClass: 'endianness_mismatch',
    visibility: 'Public',
    goal: 'The 3-qubit QFT finishes with the bit-reversed Fourier state. Restore little-endian output order across q[0..2].',
    brokenQasm: LAB_DEFINITIONS.find((l) => l.id === 'qft-3q')!.brokenQasm,
    sampleAttempts: [
      {
        id: 'att-4',
        timestamp: 'Sample Attempt #1',
        fidelityPct: 14.6,
        bugClass: 'endianness_mismatch',
        summary: 'Bit-reversed state matched reference at 100.0% fidelity.',
        isSample: true,
      },
    ],
  },
  {
    id: 'teleport-angle-drift',
    title: 'Correct the Teleported State Angle',
    algorithm: 'Teleportation',
    difficulty: 'Intermediate',
    baseLabId: 'teleportation',
    targetBugClass: 'wrong_rotation_angle',
    visibility: 'Public',
    goal: 'Bob’s qubit q[2] receives a tilted state whose Bloch polar angle is half the target RY(π/3)|0⟩ preparation. Fix the preparation rotation.',
    brokenQasm: LAB_DEFINITIONS.find((l) => l.id === 'teleportation')!.brokenQasm,
    sampleAttempts: [
      {
        id: 'att-5',
        timestamp: 'Sample Attempt #1',
        fidelityPct: 93.3,
        bugClass: 'wrong_rotation_angle',
        summary: 'RY on q[0] rotated to 30.0° instead of 60.0°.',
        isSample: true,
      },
    ],
  },
];

export function loadAllChallenges(): ChallengeDefinition[] {
  if (typeof window === 'undefined') return SEED_CHALLENGES;
  try {
    const raw = window.localStorage.getItem(CUSTOM_CHALLENGES_KEY);
    if (!raw) return SEED_CHALLENGES;
    const custom = JSON.parse(raw) as ChallengeDefinition[];
    return Array.isArray(custom) ? [...custom, ...SEED_CHALLENGES] : SEED_CHALLENGES;
  } catch {
    return SEED_CHALLENGES;
  }
}

export function saveCustomChallenge(challenge: ChallengeDefinition): ChallengeDefinition[] {
  const existing = loadAllChallenges().filter((c) => c.isCustom);
  const nextCustom = [challenge, ...existing];
  try {
    window.localStorage.setItem(CUSTOM_CHALLENGES_KEY, JSON.stringify(nextCustom));
  } catch {
    // Ignore storage quota errors
  }
  return [...nextCustom, ...SEED_CHALLENGES];
}
