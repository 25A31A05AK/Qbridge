import { type LabDiagnosisContext } from '../diagnosis/types';
import { simulateSync } from '../engine/statevector';
import { type SimulationResult } from '../engine/types';
import { parseQasm } from '../ir/qasmParser';
import { type CircuitIR } from '../ir/types';

export interface LabDefinition {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  numQubits: number;
  goal: string;
  referenceQasm: string;
  brokenQasm: string;
  brokenLabel: string;
  brokenDescription: string;
  diagnosisContext: LabDiagnosisContext;
}

export const LAB_DEFINITIONS: LabDefinition[] = [
  {
    id: 'bell-state',
    title: 'Bell State (|Φ−⟩)',
    subtitle: 'Entanglement & relative phase',
    difficulty: 'Beginner',
    numQubits: 2,
    goal: 'Prepare the maximally entangled Bell state (|00⟩ − |11⟩)/√2 with a π relative phase on |11⟩.',
    referenceQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[2] q;',
      'bit[2] c;',
      '',
      'h q[0];',
      'z q[0];',
      'cx q[0], q[1];',
    ].join('\n'),
    brokenQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[2] q;',
      'bit[2] c;',
      '',
      'h q[0];',
      'cx q[0], q[1];',
    ].join('\n'),
    brokenLabel: 'Broken: Missing Phase',
    brokenDescription:
      'Produces 50/50 |00⟩ and |11⟩ probabilities, but misses the relative phase flip needed for |Φ−⟩.',
    diagnosisContext: {
      labId: 'bell-state',
      category: 'entanglement',
      reviewLink: {
        label: 'Review Superposition & Relative Phase',
        to: '/courses/superposition-entanglement',
      },
    },
  },
  {
    id: 'deutsch-jozsa',
    title: 'Deutsch-Jozsa (2 Qubits)',
    subtitle: 'Phase kickback & ancilla state',
    difficulty: 'Intermediate',
    numQubits: 2,
    goal: 'Use phase kickback on a balanced CX oracle so query qubit q[0] ends in |1⟩ while ancilla q[1] stays separable in |−⟩.',
    referenceQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[2] q;',
      'bit[2] c;',
      '',
      'x q[1];',
      'h q[0];',
      'h q[1];',
      'barrier;',
      'cx q[0], q[1];',
      'barrier;',
      'h q[0];',
    ].join('\n'),
    brokenQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[2] q;',
      'bit[2] c;',
      '',
      'x q[1];',
      'h q[0];',
      'barrier;',
      'cx q[0], q[1];',
      'barrier;',
      'h q[0];',
    ].join('\n'),
    brokenLabel: 'Broken: Entangled Ancilla',
    brokenDescription:
      'Ancilla q[1] is not prepared in the |−⟩ eigenstate, leaving q[1] entangled with the query wire.',
    diagnosisContext: {
      labId: 'deutsch-jozsa',
      category: 'phase',
      ancillaQubits: [1],
      reviewLink: {
        label: 'Review Deutsch-Jozsa & Phase Kickback',
        to: '/courses/deutsch-jozsa-kickback',
      },
    },
  },
  {
    id: 'grover-2q',
    title: "Grover's Search (2 Qubits)",
    subtitle: 'Oracle marking & amplitude amplification',
    difficulty: 'Intermediate',
    numQubits: 2,
    goal: 'Search a 4-item space for |11⟩ with 100% probability in one oracle + diffusion iteration.',
    referenceQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[2] q;',
      'bit[2] c;',
      '',
      'h q[0];',
      'h q[1];',
      'barrier;',
      'cz q[0], q[1];',
      'barrier;',
      'h q[0];',
      'h q[1];',
      'x q[0];',
      'x q[1];',
      'cz q[0], q[1];',
      'x q[0];',
      'x q[1];',
      'h q[0];',
      'h q[1];',
    ].join('\n'),
    brokenQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[2] q;',
      'bit[2] c;',
      '',
      'h q[0];',
      'h q[1];',
      'barrier;',
      'cz q[0], q[1];',
    ].join('\n'),
    brokenLabel: 'Broken: Missing Diffusion',
    brokenDescription:
      'Marks |11⟩ with a negative phase, then stops before the diffusion operator can amplify it.',
    diagnosisContext: {
      labId: 'grover-2q',
      category: 'grover',
      oracleSliceIndex: 3,
      reviewLink: {
        label: "Review Grover's Search & Diffusion",
        to: '/courses/grovers-search',
      },
    },
  },
  {
    id: 'qft-3q',
    title: 'QFT (3 Qubits)',
    subtitle: 'Controlled rotations & bit reversal',
    difficulty: 'Advanced',
    numQubits: 3,
    goal: 'Compute the 3-qubit Quantum Fourier Transform of |001⟩ with proper output qubit order.',
    referenceQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[3] q;',
      'bit[3] c;',
      '',
      'x q[0];',
      'barrier;',
      'h q[2];',
      'p(pi/4) q[1];',
      'p(pi/4) q[2];',
      'cx q[1], q[2];',
      'p(-pi/4) q[2];',
      'cx q[1], q[2];',
      'p(pi/8) q[0];',
      'p(pi/8) q[2];',
      'cx q[0], q[2];',
      'p(-pi/8) q[2];',
      'cx q[0], q[2];',
      'h q[1];',
      'p(pi/4) q[0];',
      'p(pi/4) q[1];',
      'cx q[0], q[1];',
      'p(-pi/4) q[1];',
      'cx q[0], q[1];',
      'h q[0];',
      'barrier;',
      'swap q[0], q[2];',
    ].join('\n'),
    brokenQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[3] q;',
      'bit[3] c;',
      '',
      'x q[0];',
      'barrier;',
      'h q[2];',
      'p(pi/4) q[1];',
      'p(pi/4) q[2];',
      'cx q[1], q[2];',
      'p(-pi/4) q[2];',
      'cx q[1], q[2];',
      'p(pi/8) q[0];',
      'p(pi/8) q[2];',
      'cx q[0], q[2];',
      'p(-pi/8) q[2];',
      'cx q[0], q[2];',
      'h q[1];',
      'p(pi/4) q[0];',
      'p(pi/4) q[1];',
      'cx q[0], q[1];',
      'p(-pi/4) q[1];',
      'cx q[0], q[1];',
      'h q[0];',
    ].join('\n'),
    brokenLabel: 'Broken: Bit-Order Swap Omitted',
    brokenDescription:
      'Computes the Fourier phases correctly, but omits the final SWAP, leaving the register in reversed bit order.',
    diagnosisContext: {
      labId: 'qft-3q',
      category: 'qft',
      reviewLink: {
        label: 'Review Phase Kickback & Qubit Ordering',
        to: '/courses/deutsch-jozsa-kickback',
      },
    },
  },
  {
    id: 'teleportation',
    title: 'Quantum Teleportation',
    subtitle: 'Deferred measurement & state transfer',
    difficulty: 'Intermediate',
    numQubits: 3,
    goal: 'Prepare a tilted state RY(π/3)|0⟩ on q[0] and coherently teleport it to Bob’s qubit q[2].',
    referenceQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[3] q;',
      'bit[3] c;',
      '',
      'ry(pi/3) q[0];',
      'h q[1];',
      'cx q[1], q[2];',
      'barrier;',
      'cx q[0], q[1];',
      'h q[0];',
      'barrier;',
      'cx q[1], q[2];',
      'cz q[0], q[2];',
    ].join('\n'),
    brokenQasm: [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[3] q;',
      'bit[3] c;',
      '',
      'ry(pi/6) q[0];',
      'h q[1];',
      'cx q[1], q[2];',
      'barrier;',
      'cx q[0], q[1];',
      'h q[0];',
      'barrier;',
      'cx q[1], q[2];',
      'cz q[0], q[2];',
    ].join('\n'),
    brokenLabel: 'Broken: Wrong State-Prep Angle',
    brokenDescription:
      'Prepares q[0] with RY(π/6) instead of RY(π/3), teleporting an under-rotated state to q[2].',
    diagnosisContext: {
      labId: 'teleportation',
      category: 'teleportation',
      reviewLink: {
        label: 'Review Superposition & Entanglement',
        to: '/courses/superposition-entanglement',
      },
    },
  },
];

export interface CompiledReferenceLab {
  lab: LabDefinition;
  referenceCircuit: CircuitIR;
  referenceSim: SimulationResult;
}

const referenceCache = new Map<string, CompiledReferenceLab>();

export function getCompiledReferenceLab(labId: string): CompiledReferenceLab | null {
  const cached = referenceCache.get(labId);
  if (cached) return cached;

  const lab = LAB_DEFINITIONS.find((item) => item.id === labId);
  if (!lab) return null;

  const parsed = parseQasm(lab.referenceQasm);
  if (!parsed.ok) {
    throw new Error(`Invalid reference QASM in lab "${lab.id}": ${parsed.errors[0]?.message}`);
  }
  const referenceSim = simulateSync(parsed.circuit);
  const compiled: CompiledReferenceLab = {
    lab,
    referenceCircuit: parsed.circuit,
    referenceSim,
  };
  referenceCache.set(labId, compiled);
  return compiled;
}
