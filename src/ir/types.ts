export const MAX_QUBITS = 12;

export type GateName =
  | 'h'
  | 'x'
  | 'y'
  | 'z'
  | 's'
  | 't'
  | 'rx'
  | 'ry'
  | 'rz'
  | 'p'
  | 'cx'
  | 'cz'
  | 'swap'
  | 'ccx'
  | 'measure'
  | 'barrier';

export type SingleQubitGateName = 'h' | 'x' | 'y' | 'z' | 's' | 't';
export type ParameterizedGateName = 'rx' | 'ry' | 'rz' | 'p';
export type TwoQubitGateName = 'cx' | 'cz' | 'swap';
export type ThreeQubitGateName = 'ccx';

export interface GateSpec {
  name: GateName;
  label: string;
  qubits: number;
  hasAngle: boolean;
  category: 'single' | 'phase' | 'rotation' | 'multi' | 'structural';
  description: string;
}

export const GATE_SPECS: Record<GateName, GateSpec> = {
  h: {
    name: 'h',
    label: 'H',
    qubits: 1,
    hasAngle: false,
    category: 'single',
    description: 'Hadamard — creates equal superposition',
  },
  x: {
    name: 'x',
    label: 'X',
    qubits: 1,
    hasAngle: false,
    category: 'single',
    description: 'Pauli-X — bit flip (π rotation around X)',
  },
  y: {
    name: 'y',
    label: 'Y',
    qubits: 1,
    hasAngle: false,
    category: 'single',
    description: 'Pauli-Y — bit and phase flip',
  },
  z: {
    name: 'z',
    label: 'Z',
    qubits: 1,
    hasAngle: false,
    category: 'phase',
    description: 'Pauli-Z — π relative phase flip',
  },
  s: {
    name: 's',
    label: 'S',
    qubits: 1,
    hasAngle: false,
    category: 'phase',
    description: 'Phase S — π/2 relative phase gate',
  },
  t: {
    name: 't',
    label: 'T',
    qubits: 1,
    hasAngle: false,
    category: 'phase',
    description: 'T gate — π/4 relative phase gate',
  },
  rx: {
    name: 'rx',
    label: 'RX',
    qubits: 1,
    hasAngle: true,
    category: 'rotation',
    description: 'Rotation around X axis by θ',
  },
  ry: {
    name: 'ry',
    label: 'RY',
    qubits: 1,
    hasAngle: true,
    category: 'rotation',
    description: 'Rotation around Y axis by θ',
  },
  rz: {
    name: 'rz',
    label: 'RZ',
    qubits: 1,
    hasAngle: true,
    category: 'rotation',
    description: 'Rotation around Z axis by θ',
  },
  p: {
    name: 'p',
    label: 'P',
    qubits: 1,
    hasAngle: true,
    category: 'phase',
    description: 'Phase shift P(φ) on |1⟩ amplitude',
  },
  cx: {
    name: 'cx',
    label: 'CNOT',
    qubits: 2,
    hasAngle: false,
    category: 'multi',
    description: 'Controlled-NOT (control, target)',
  },
  cz: {
    name: 'cz',
    label: 'CZ',
    qubits: 2,
    hasAngle: false,
    category: 'multi',
    description: 'Controlled-Z phase gate',
  },
  swap: {
    name: 'swap',
    label: 'SWAP',
    qubits: 2,
    hasAngle: false,
    category: 'multi',
    description: 'Swap quantum states of two qubits',
  },
  ccx: {
    name: 'ccx',
    label: 'Toffoli',
    qubits: 3,
    hasAngle: false,
    category: 'multi',
    description: 'Double-controlled-NOT (c1, c2, target)',
  },
  measure: {
    name: 'measure',
    label: 'M',
    qubits: 1,
    hasAngle: false,
    category: 'structural',
    description: 'Measure qubit into classical bit',
  },
  barrier: {
    name: 'barrier',
    label: 'Barrier',
    qubits: 0,
    hasAngle: false,
    category: 'structural',
    description: 'Visual and scheduling slice boundary',
  },
};

export interface CircuitOp {
  id: string;
  gate: GateName;
  qubits: number[];
  cbit?: number;
  angle?: number;
  slice: number;
  line?: number;
}

export interface CircuitIR {
  numQubits: number;
  numBits: number;
  qubitRegister: string;
  bitRegister: string;
  ops: CircuitOp[];
}

export interface CircuitSlice {
  index: number;
  ops: CircuitOp[];
}

export interface QasmDiagnostic {
  line: number;
  column: number;
  message: string;
  code:
    | 'SYNTAX_ERROR'
    | 'UNSUPPORTED_CONSTRUCT'
    | 'UNKNOWN_GATE'
    | 'INVALID_ARITY'
    | 'INVALID_PARAM'
    | 'OUT_OF_RANGE'
    | 'DUPLICATE_QUBIT'
    | 'CIRCUIT_TOO_LARGE';
}

export type QasmParseResult =
  | { ok: true; circuit: CircuitIR }
  | { ok: false; errors: QasmDiagnostic[]; detectedQubits?: number };
