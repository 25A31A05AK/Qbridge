export interface ConceptMasteryItem {
  concept: string;
  mastery: number;
  target: number;
}

export interface SampleLabAttempt {
  id: string;
  labId: string;
  labTitle: string;
  dateLabel: string;
  diagnosisCategory: string;
  resolved: boolean;
  fidelityPct: number;
}

export interface SampleBadge {
  id: string;
  title: string;
  criteria: string;
  earned: boolean;
}

export const SAMPLE_PROGRESS_DATA = {
  learnerName: 'Sample Learner (Prototype)',
  totalLearningTime: '4h 20m',
  streakDays: 5,
  completedLabs: 3,
  totalLabs: 5,
  completionPct: 60,
  recommendedNextLab: {
    labId: 'qft-3q',
    title: 'QFT (3 Qubits) — Broken: Bit-Order Swap Omitted',
    reason: 'Practice diagnosing endianness_mismatch on multi-qubit Fourier outputs.',
  },
  conceptMastery: [
    { concept: 'Superposition', mastery: 88, target: 85 },
    { concept: 'Entanglement', mastery: 76, target: 80 },
    { concept: 'Phase', mastery: 64, target: 80 },
    { concept: 'Interference', mastery: 58, target: 75 },
    { concept: 'Measurement', mastery: 82, target: 80 },
    { concept: 'Oracles', mastery: 45, target: 75 },
  ] as ConceptMasteryItem[],
  recentAttempts: [
    {
      id: 'att-sample-1',
      labId: 'bell-state',
      labTitle: 'Bell State (|Φ−⟩)',
      dateLabel: 'Sample Session · Today',
      diagnosisCategory: 'wrong_or_missing_phase',
      resolved: true,
      fidelityPct: 100,
    },
    {
      id: 'att-sample-2',
      labId: 'deutsch-jozsa',
      labTitle: 'Deutsch-Jozsa (2 Qubits)',
      dateLabel: 'Sample Session · Yesterday',
      diagnosisCategory: 'ancilla_not_uncomputed',
      resolved: true,
      fidelityPct: 100,
    },
    {
      id: 'att-sample-3',
      labId: 'grover-2q',
      labTitle: "Grover's Search (2 Qubits)",
      dateLabel: 'Sample Session · 2 days ago',
      diagnosisCategory: 'missing_diffusion_step',
      resolved: false,
      fidelityPct: 25,
    },
  ] as SampleLabAttempt[],
  badges: [
    {
      id: 'badge-phase',
      title: 'Phase Detective',
      criteria: 'Resolved a wrong_or_missing_phase bug using phase wheels',
      earned: true,
    },
    {
      id: 'badge-kickback',
      title: 'Separable Ancilla',
      criteria: 'Restored ancilla purity = 1.0 in Deutsch-Jozsa',
      earned: true,
    },
    {
      id: 'badge-grover',
      title: 'Mean Reflector',
      criteria: 'Amplify Grover target state to 100% probability',
      earned: false,
    },
  ] as SampleBadge[],
  savedCircuits: [
    {
      id: 'saved-1',
      title: 'Bell |Φ−⟩ Verified',
      qubits: 2,
      labId: 'bell-state',
      updatedAt: 'Sample save',
    },
    {
      id: 'saved-2',
      title: 'Teleportation Draft',
      qubits: 3,
      labId: 'teleportation',
      updatedAt: 'Sample save',
    },
  ],
};
