import { type CircuitIR, type CircuitOp } from './types';

const PI_FRACTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: '0' },
  { value: Math.PI, label: 'pi' },
  { value: -Math.PI, label: '-pi' },
  { value: Math.PI / 2, label: 'pi/2' },
  { value: -Math.PI / 2, label: '-pi/2' },
  { value: Math.PI / 4, label: 'pi/4' },
  { value: -Math.PI / 4, label: '-pi/4' },
  { value: (3 * Math.PI) / 4, label: '3*pi/4' },
  { value: (-3 * Math.PI) / 4, label: '-3*pi/4' },
  { value: Math.PI / 3, label: 'pi/3' },
  { value: -Math.PI / 3, label: '-pi/3' },
  { value: (2 * Math.PI) / 3, label: '2*pi/3' },
  { value: Math.PI / 6, label: 'pi/6' },
  { value: -Math.PI / 6, label: '-pi/6' },
  { value: Math.PI / 8, label: 'pi/8' },
  { value: -Math.PI / 8, label: '-pi/8' },
  { value: 2 * Math.PI, label: '2*pi' },
];

export function formatAngle(rad: number): string {
  for (const frac of PI_FRACTIONS) {
    if (Math.abs(rad - frac.value) < 1e-6) {
      return frac.label;
    }
  }
  return Number(rad.toFixed(4)).toString();
}

function formatOp(op: CircuitOp, qReg: string, cReg: string): string {
  if (op.gate === 'barrier') {
    if (op.qubits.length === 0) return 'barrier;';
    return `barrier ${op.qubits.map((q) => `${qReg}[${q}]`).join(', ')};`;
  }
  if (op.gate === 'measure') {
    const cIdx = op.cbit ?? op.qubits[0];
    return `measure ${qReg}[${op.qubits[0]}] -> ${cReg}[${cIdx}];`;
  }
  const param = op.angle !== undefined ? `(${formatAngle(op.angle)})` : '';
  const args = op.qubits.map((q) => `${qReg}[${q}]`).join(', ');
  return `${op.gate}${param} ${args};`;
}

export function serializeQasm(circuit: CircuitIR): string {
  const lines: string[] = ['OPENQASM 3.0;', 'include "stdgates.inc";'];
  const qReg = circuit.qubitRegister || 'q';
  const cReg = circuit.bitRegister || 'c';

  if (circuit.numQubits > 0) {
    lines.push(`qubit[${circuit.numQubits}] ${qReg};`);
  }
  if (circuit.numBits > 0) {
    lines.push(`bit[${circuit.numBits}] ${cReg};`);
  }

  const ordered = [...circuit.ops].sort((a, b) => a.slice - b.slice);
  if (ordered.length > 0) {
    lines.push('');
    for (const op of ordered) {
      lines.push(formatOp(op, qReg, cReg));
    }
  }

  return lines.join('\n');
}
