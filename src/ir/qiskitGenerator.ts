import { formatAngle } from './qasmSerializer';
import { type CircuitIR } from './types';

function toPythonAngle(expr: string): string {
  return expr.replace(/\bpi\b/g, 'math.pi');
}

export function generateQiskitCode(circuit: CircuitIR): string {
  if (circuit.numQubits === 0) {
    return [
      'from qiskit import QuantumCircuit',
      '',
      '# Declare at least one qubit to build a QuantumCircuit',
      'qc = QuantumCircuit(0)',
    ].join('\n');
  }

  const usesPi = circuit.ops.some(
    (op) => op.angle !== undefined && formatAngle(op.angle).includes('pi'),
  );

  const lines: string[] = ['from qiskit import QuantumCircuit'];
  if (usesPi) lines.push('import math');
  lines.push('');
  lines.push(
    circuit.numBits > 0
      ? `qc = QuantumCircuit(${circuit.numQubits}, ${circuit.numBits})`
      : `qc = QuantumCircuit(${circuit.numQubits})`,
  );

  const ordered = [...circuit.ops].sort((a, b) => a.slice - b.slice);
  for (const op of ordered) {
    if (op.gate === 'barrier') {
      if (op.qubits.length === 0) {
        lines.push('qc.barrier()');
      } else {
        lines.push(`qc.barrier(${op.qubits.join(', ')})`);
      }
      continue;
    }

    if (op.gate === 'measure') {
      lines.push(`qc.measure(${op.qubits[0]}, ${op.cbit ?? op.qubits[0]})`);
      continue;
    }

    if (op.angle !== undefined) {
      const pyAngle = toPythonAngle(formatAngle(op.angle));
      lines.push(`qc.${op.gate}(${pyAngle}, ${op.qubits.join(', ')})`);
      continue;
    }

    lines.push(`qc.${op.gate}(${op.qubits.join(', ')})`);
  }

  return lines.join('\n');
}
