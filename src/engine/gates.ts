import { type GateName } from '../ir/types';
import { type Complex } from './types';

export type Matrix2x2 = [
  [Complex, Complex],
  [Complex, Complex],
];

const INV_SQRT2 = Math.SQRT1_2;
const C0: Complex = { re: 0, im: 0 };
const C1: Complex = { re: 1, im: 0 };
const CN1: Complex = { re: -1, im: 0 };
const CI: Complex = { re: 0, im: 1 };
const CNI: Complex = { re: 0, im: -1 };

export function getSingleQubitMatrix(gate: GateName, angle = 0): Matrix2x2 | null {
  switch (gate) {
    case 'h':
      return [
        [{ re: INV_SQRT2, im: 0 }, { re: INV_SQRT2, im: 0 }],
        [{ re: INV_SQRT2, im: 0 }, { re: -INV_SQRT2, im: 0 }],
      ];
    case 'x':
      return [
        [C0, C1],
        [C1, C0],
      ];
    case 'y':
      return [
        [C0, CNI],
        [CI, C0],
      ];
    case 'z':
      return [
        [C1, C0],
        [C0, CN1],
      ];
    case 's':
      return [
        [C1, C0],
        [C0, CI],
      ];
    case 't': {
      const c = Math.cos(Math.PI / 4);
      const s = Math.sin(Math.PI / 4);
      return [
        [C1, C0],
        [C0, { re: c, im: s }],
      ];
    }
    case 'p':
      return [
        [C1, C0],
        [C0, { re: Math.cos(angle), im: Math.sin(angle) }],
      ];
    case 'rx': {
      const half = angle / 2;
      const c = Math.cos(half);
      const s = Math.sin(half);
      return [
        [{ re: c, im: 0 }, { re: 0, im: -s }],
        [{ re: 0, im: -s }, { re: c, im: 0 }],
      ];
    }
    case 'ry': {
      const half = angle / 2;
      const c = Math.cos(half);
      const s = Math.sin(half);
      return [
        [{ re: c, im: 0 }, { re: -s, im: 0 }],
        [{ re: s, im: 0 }, { re: c, im: 0 }],
      ];
    }
    case 'rz': {
      const half = angle / 2;
      const c = Math.cos(half);
      const s = Math.sin(half);
      return [
        [{ re: c, im: -s }, C0],
        [C0, { re: c, im: s }],
      ];
    }
    default:
      return null;
  }
}
