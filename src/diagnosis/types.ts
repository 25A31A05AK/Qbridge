export type BugClass =
  | 'match'
  | 'wrong_or_missing_phase'
  | 'endianness_mismatch'
  | 'ancilla_not_uncomputed'
  | 'wrong_rotation_angle'
  | 'missing_diffusion_step'
  | 'qubit_count_mismatch'
  | 'general_divergence';

export interface DiagnosisFinding {
  bugClass: BugClass;
  severity: 'ok' | 'error';
  title: string;
  summary: string;
  firstDivergingSlice: number | null;
  affectedQubits: number[];
  finalFidelity: number;
  firstSliceFidelity: number;
  probabilityDistance: number;
  details: string[];
}

export type HintLevel = 1 | 2 | 3;

export interface TutorHint {
  level: HintLevel;
  label: string;
  content: string;
  reviewLink?: {
    label: string;
    to: string;
  };
}

export interface LabDiagnosisContext {
  labId: string;
  category: 'entanglement' | 'phase' | 'grover' | 'qft' | 'teleportation';
  ancillaQubits?: number[];
  oracleSliceIndex?: number;
  reviewLink: {
    label: string;
    to: string;
  };
}
