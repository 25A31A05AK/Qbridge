import { type CircuitIR, type CircuitOp } from '../ir/types';

export interface Complex {
  re: number;
  im: number;
}

export interface BasisAmplitude {
  index: number;
  ket: string;
  re: number;
  im: number;
  magnitude: number;
  probability: number;
  /** Phase angle in radians in (-pi, pi] */
  phaseRad: number;
  /** Phase angle in degrees in (-180, 180] */
  phaseDeg: number;
}

export interface QubitBlochState {
  qubit: number;
  x: number;
  y: number;
  z: number;
  /** Magnitude of Bloch vector in [0, 1]; shrinks below 1 when entangled */
  length: number;
  /** Tr(rho^2) in [0.5, 1] */
  purity: number;
  isEntangled: boolean;
}

export interface SliceSnapshot {
  sliceIndex: number;
  label: string;
  ops: CircuitOp[];
  /** Interleaved Float64Array [re0, im0, re1, im1, ...] */
  statevector: Float64Array;
  probabilities: Float64Array;
  bloch: QubitBlochState[];
  measuredBits: Record<number, number>;
}

export interface SimulationResult {
  numQubits: number;
  numBits: number;
  slices: SliceSnapshot[];
  durationMs: number;
}

export interface SimulationOptions {
  /** Optional limit on snapshots if needed; defaults to all slices */
  includeInitial?: boolean;
}

export interface SimulatorEngine {
  readonly name: string;
  simulate(circuit: CircuitIR, options?: SimulationOptions): Promise<SimulationResult>;
  dispose(): void;
}
