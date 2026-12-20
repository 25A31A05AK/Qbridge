import {
  GATE_SPECS,
  MAX_QUBITS,
  type CircuitIR,
  type CircuitOp,
  type CircuitSlice,
  type GateName,
  type QasmDiagnostic,
  type QasmParseResult,
} from './types';

interface RegisterDecl {
  name: string;
  size: number;
  offset: number;
}

const UNSUPPORTED_KEYWORDS = new Set([
  'for',
  'while',
  'if',
  'else',
  'gate',
  'def',
  'defcal',
  'reset',
  'delay',
  'qreg',
  'creg',
  'switch',
  'case',
  'box',
  'extern',
]);

/** Safe recursive-descent arithmetic expression evaluator for gate angles (no eval). */
export function evaluateAngleExpr(expr: string): number | null {
  const input = expr.trim();
  if (!input) return null;

  let pos = 0;

  const skipWs = () => {
    while (pos < input.length && /\s/.test(input[pos])) pos += 1;
  };

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      skipWs();
      const ch = input[pos];
      if (ch === '+' || ch === '-') {
        pos += 1;
        const right = parseTerm();
        if (right === null) return null;
        left = ch === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parseFactor();
    if (left === null) return null;
    while (true) {
      skipWs();
      const ch = input[pos];
      if (ch === '*' || ch === '/') {
        pos += 1;
        const right = parseFactor();
        if (right === null) return null;
        if (ch === '/') {
          if (Math.abs(right) < 1e-15) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parseFactor = (): number | null => {
    skipWs();
    const ch = input[pos];
    if (ch === '+') {
      pos += 1;
      return parseFactor();
    }
    if (ch === '-') {
      pos += 1;
      const val = parseFactor();
      return val === null ? null : -val;
    }
    if (ch === '(') {
      pos += 1;
      const inner = parseExpr();
      skipWs();
      if (inner === null || input[pos] !== ')') return null;
      pos += 1;
      return inner;
    }

    const rest = input.slice(pos);
    const numMatch = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
    if (numMatch) {
      pos += numMatch[0].length;
      const num = Number(numMatch[0]);
      return Number.isFinite(num) ? num : null;
    }

    const idMatch = rest.match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
    if (idMatch) {
      pos += idMatch[0].length;
      const sym = idMatch[0].toLowerCase();
      if (sym === 'pi') return Math.PI;
      if (sym === 'tau') return Math.PI * 2;
      if (sym === 'e') return Math.E;
      return null;
    }

    return null;
  };

  const value = parseExpr();
  skipWs();
  if (value === null || pos !== input.length || !Number.isFinite(value)) {
    return null;
  }
  return value;
}

interface RawStatement {
  text: string;
  line: number;
  column: number;
}

function splitStatements(source: string): { statements: RawStatement[]; errors: QasmDiagnostic[] } {
  const statements: RawStatement[] = [];
  const errors: QasmDiagnostic[] = [];

  let line = 1;
  let col = 1;
  let current = '';
  let stmtStartLine = 1;
  let stmtStartCol = 1;
  let inString = false;
  let inLineComment = false;
  let inBlockComment = false;

  const pushChar = (ch: string) => {
    if (current.length === 0) {
      if (/\s/.test(ch)) return;
      stmtStartLine = line;
      stmtStartCol = col;
    }
    current += ch;
  };

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      continue;
    }

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 1;
        col += 2;
      } else if (ch === '\n') {
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      continue;
    }

    if (inString) {
      pushChar(ch);
      if (ch === '"' && source[i - 1] !== '\\') {
        inString = false;
      }
      if (ch === '\n') {
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      i += 1;
      col += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 1;
      col += 2;
      continue;
    }
    if (ch === '"') {
      inString = true;
      pushChar(ch);
      col += 1;
      continue;
    }

    if (ch === '{' || ch === '}') {
      const trimmed = current.trim();
      const head = trimmed.split(/\s+/)[0]?.toLowerCase() ?? '';
      errors.push({
        line: stmtStartLine,
        column: stmtStartCol,
        code: 'UNSUPPORTED_CONSTRUCT',
        message: UNSUPPORTED_KEYWORDS.has(head)
          ? `Unsupported OpenQASM construct "${head}" — loops, custom gates, and classical control are outside QBridge's subset.`
          : 'Block syntax "{ ... }" is not supported in QBridge OpenQASM 3 subset.',
      });
      return { statements, errors };
    }

    if (ch === ';') {
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        statements.push({ text: trimmed, line: stmtStartLine, column: stmtStartCol });
      }
      current = '';
      col += 1;
      continue;
    }

    pushChar(ch);
    if (ch === '\n') {
      line += 1;
      col = 1;
    } else {
      col += 1;
    }
  }

  if (current.trim().length > 0) {
    errors.push({
      line: stmtStartLine,
      column: stmtStartCol,
      code: 'SYNTAX_ERROR',
      message: 'Missing trailing semicolon ";" at end of statement.',
    });
  }

  return { statements, errors };
}

function splitArgsTopLevel(raw: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);

    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) parts.push(current.trim());
  return parts;
}

function resolveRef(
  token: string,
  registers: Map<string, RegisterDecl>,
  kind: 'qubit' | 'bit',
  line: number,
  col: number,
): { indices: number[] } | { error: QasmDiagnostic } {
  const indexed = token.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\[\s*(\d+)\s*\]$/);
  if (indexed) {
    const reg = registers.get(indexed[1]);
    if (!reg) {
      return {
        error: {
          line,
          column: col,
          code: 'OUT_OF_RANGE',
          message: `Undeclared ${kind} register "${indexed[1]}".`,
        },
      };
    }
    const idx = Number(indexed[2]);
    if (!Number.isInteger(idx) || idx < 0 || idx >= reg.size) {
      return {
        error: {
          line,
          column: col,
          code: 'OUT_OF_RANGE',
          message: `${kind} index ${indexed[1]}[${idx}] is out of range (size ${reg.size}).`,
        },
      };
    }
    return { indices: [reg.offset + idx] };
  }

  const whole = token.match(/^([a-zA-Z_][a-zA-Z0-9_]*)$/);
  if (whole) {
    const reg = registers.get(whole[1]);
    if (!reg) {
      return {
        error: {
          line,
          column: col,
          code: 'OUT_OF_RANGE',
          message: `Undeclared ${kind} register "${whole[1]}".`,
        },
      };
    }
    const indices: number[] = [];
    for (let i = 0; i < reg.size; i += 1) indices.push(reg.offset + i);
    return { indices };
  }

  return {
    error: {
      line,
      column: col,
      code: 'SYNTAX_ERROR',
      message: `Invalid ${kind} reference "${token}".`,
    },
  };
}

/** Assigns deterministic ASAP slice indices while preserving barrier boundaries. */
export function assignSlices(ops: Omit<CircuitOp, 'slice'>[], numQubits: number): CircuitOp[] {
  const nextFreeSlice = new Array<number>(Math.max(1, numQubits)).fill(0);
  let globalBarrierFloor = 0;
  const scheduled: CircuitOp[] = [];

  for (const op of ops) {
    if (op.gate === 'barrier') {
      const targetQubits =
        op.qubits.length > 0 ? op.qubits : Array.from({ length: numQubits }, (_, i) => i);
      let maxSlice = globalBarrierFloor;
      for (const q of targetQubits) {
        if (nextFreeSlice[q] > maxSlice) maxSlice = nextFreeSlice[q];
      }
      scheduled.push({ ...op, slice: maxSlice });
      for (const q of targetQubits) {
        nextFreeSlice[q] = maxSlice + 1;
      }
      if (op.qubits.length === 0 || targetQubits.length === numQubits) {
        globalBarrierFloor = maxSlice + 1;
      }
      continue;
    }

    let slice = globalBarrierFloor;
    for (const q of op.qubits) {
      if (nextFreeSlice[q] > slice) slice = nextFreeSlice[q];
    }
    scheduled.push({ ...op, slice });
    for (const q of op.qubits) {
      nextFreeSlice[q] = slice + 1;
    }
  }

  return scheduled;
}

export function groupCircuitSlices(circuit: CircuitIR): CircuitSlice[] {
  if (circuit.ops.length === 0) return [];
  const maxSlice = Math.max(...circuit.ops.map((op) => op.slice));
  const slices: CircuitSlice[] = [];
  for (let i = 0; i <= maxSlice; i += 1) {
    const sliceOps = circuit.ops.filter((op) => op.slice === i);
    if (sliceOps.length > 0) {
      slices.push({ index: i, ops: sliceOps });
    }
  }
  return slices;
}

export function parseQasm(source: string): QasmParseResult {
  const { statements, errors: splitErrors } = splitStatements(source);
  if (splitErrors.length > 0) {
    return { ok: false, errors: splitErrors };
  }

  const errors: QasmDiagnostic[] = [];
  const qubitRegs = new Map<string, RegisterDecl>();
  const bitRegs = new Map<string, RegisterDecl>();
  let totalQubits = 0;
  let totalBits = 0;
  let primaryQubitReg = 'q';
  let primaryBitReg = 'c';
  const rawOps: Omit<CircuitOp, 'slice'>[] = [];
  let opSeq = 0;

  for (const stmt of statements) {
    const text = stmt.text;

    if (/^OPENQASM\b/i.test(text)) {
      const verMatch = text.match(/^OPENQASM\s+(\d+(?:\.\d+)?)$/i);
      if (!verMatch || !verMatch[1].startsWith('3')) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'UNSUPPORTED_CONSTRUCT',
          message: `Only OpenQASM 3.x headers are supported (found "${text}").`,
        });
      }
      continue;
    }

    if (/^include\b/i.test(text)) {
      if (!/^include\s+"stdgates\.inc"$/i.test(text)) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'UNSUPPORTED_CONSTRUCT',
          message: `Unsupported include "${text}". Only "stdgates.inc" is allowed.`,
        });
      }
      continue;
    }

    const headWord = text.split(/[\s([]/)[0]?.toLowerCase() ?? '';
    if (UNSUPPORTED_KEYWORDS.has(headWord)) {
      errors.push({
        line: stmt.line,
        column: stmt.column,
        code: 'UNSUPPORTED_CONSTRUCT',
        message: `Unsupported OpenQASM keyword "${headWord}". Loops, classical control, custom gates, and OpenQASM 2 qreg/creg are not supported.`,
      });
      continue;
    }

    // qubit[N] name; or qubit name;
    const qubitDecl = text.match(/^qubit(?:\s*\[\s*(\d+)\s*\])?\s+([a-zA-Z_][a-zA-Z0-9_]*)$/);
    if (qubitDecl) {
      const size = qubitDecl[1] ? Number(qubitDecl[1]) : 1;
      const name = qubitDecl[2];
      if (!Number.isInteger(size) || size <= 0) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'INVALID_PARAM',
          message: `Qubit register "${name}" must have a positive size.`,
        });
        continue;
      }
      if (qubitRegs.has(name)) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'SYNTAX_ERROR',
          message: `Qubit register "${name}" is already declared.`,
        });
        continue;
      }
      if (qubitRegs.size === 0) primaryQubitReg = name;
      qubitRegs.set(name, { name, size, offset: totalQubits });
      totalQubits += size;
      continue;
    }

    // bit[M] name; or bit name;
    const bitDecl = text.match(/^bit(?:\s*\[\s*(\d+)\s*\])?\s+([a-zA-Z_][a-zA-Z0-9_]*)$/);
    if (bitDecl) {
      const size = bitDecl[1] ? Number(bitDecl[1]) : 1;
      const name = bitDecl[2];
      if (!Number.isInteger(size) || size <= 0) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'INVALID_PARAM',
          message: `Bit register "${name}" must have a positive size.`,
        });
        continue;
      }
      if (bitRegs.has(name)) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'SYNTAX_ERROR',
          message: `Bit register "${name}" is already declared.`,
        });
        continue;
      }
      if (bitRegs.size === 0) primaryBitReg = name;
      bitRegs.set(name, { name, size, offset: totalBits });
      totalBits += size;
      continue;
    }

    // measure q[i] -> c[j]; OR c[j] = measure q[i];
    const measureArrow = text.match(/^measure\s+(.+?)\s*->\s*(.+)$/);
    const measureAssign = text.match(/^(.+?)\s*=\s*measure\s+(.+)$/);
    if (measureArrow || measureAssign) {
      const qToken = (measureArrow ? measureArrow[1] : measureAssign![2]).trim();
      const cToken = (measureArrow ? measureArrow[2] : measureAssign![1]).trim();
      const qRes = resolveRef(qToken, qubitRegs, 'qubit', stmt.line, stmt.column);
      if ('error' in qRes) {
        errors.push(qRes.error);
        continue;
      }
      const cRes = resolveRef(cToken, bitRegs, 'bit', stmt.line, stmt.column);
      if ('error' in cRes) {
        errors.push(cRes.error);
        continue;
      }
      if (qRes.indices.length !== cRes.indices.length) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'INVALID_ARITY',
          message: `Measure width mismatch (${qRes.indices.length} qubits vs ${cRes.indices.length} bits).`,
        });
        continue;
      }
      for (let i = 0; i < qRes.indices.length; i += 1) {
        opSeq += 1;
        rawOps.push({
          id: `op-${opSeq}`,
          gate: 'measure',
          qubits: [qRes.indices[i]],
          cbit: cRes.indices[i],
          line: stmt.line,
        });
      }
      continue;
    }

    // barrier; or barrier q[0], q[1];
    if (/^barrier\b/.test(text)) {
      const rest = text.slice('barrier'.length).trim();
      if (!rest) {
        opSeq += 1;
        rawOps.push({
          id: `op-${opSeq}`,
          gate: 'barrier',
          qubits: [],
          line: stmt.line,
        });
        continue;
      }
      const args = splitArgsTopLevel(rest);
      const qIndices: number[] = [];
      let failed = false;
      for (const arg of args) {
        const res = resolveRef(arg, qubitRegs, 'qubit', stmt.line, stmt.column);
        if ('error' in res) {
          errors.push(res.error);
          failed = true;
          break;
        }
        qIndices.push(...res.indices);
      }
      if (!failed) {
        opSeq += 1;
        rawOps.push({
          id: `op-${opSeq}`,
          gate: 'barrier',
          qubits: qIndices,
          line: stmt.line,
        });
      }
      continue;
    }

    // Standard gate call: gateName(angle?) arg1, arg2...
    const gateMatch = text.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(?:\(([^)]*)\))?\s+(.+)$/);
    if (!gateMatch) {
      errors.push({
        line: stmt.line,
        column: stmt.column,
        code: 'SYNTAX_ERROR',
        message: `Unrecognized statement "${text}".`,
      });
      continue;
    }

    const rawGate = gateMatch[1].toLowerCase();
    const rawParam = gateMatch[2];
    const rawArgs = splitArgsTopLevel(gateMatch[3]);

    if (!(rawGate in GATE_SPECS) || rawGate === 'measure' || rawGate === 'barrier') {
      errors.push({
        line: stmt.line,
        column: stmt.column,
        code: 'UNKNOWN_GATE',
        message: `Unsupported gate "${gateMatch[1]}". Supported gates: h, x, y, z, s, t, rx, ry, rz, p, cx, cz, swap, ccx.`,
      });
      continue;
    }

    const gateName = rawGate as GateName;
    const spec = GATE_SPECS[gateName];

    let angle: number | undefined;
    if (spec.hasAngle) {
      if (rawParam === undefined || rawParam.trim() === '') {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'INVALID_PARAM',
          message: `Gate "${gateName}" requires an angle parameter, e.g. ${gateName}(pi/2).`,
        });
        continue;
      }
      const evaluated = evaluateAngleExpr(rawParam);
      if (evaluated === null) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'INVALID_PARAM',
          message: `Invalid angle expression "(${rawParam})" for gate "${gateName}".`,
        });
        continue;
      }
      angle = evaluated;
    } else if (rawParam !== undefined) {
      errors.push({
        line: stmt.line,
        column: stmt.column,
        code: 'INVALID_PARAM',
        message: `Gate "${gateName}" does not accept parameters.`,
      });
      continue;
    }

    if (rawArgs.length !== spec.qubits) {
      errors.push({
        line: stmt.line,
        column: stmt.column,
        code: 'INVALID_ARITY',
        message: `Gate "${gateName}" expects ${spec.qubits} qubit argument(s), got ${rawArgs.length}.`,
      });
      continue;
    }

    const resolvedArgs: number[][] = [];
    let argFailed = false;
    for (const arg of rawArgs) {
      const res = resolveRef(arg, qubitRegs, 'qubit', stmt.line, stmt.column);
      if ('error' in res) {
        errors.push(res.error);
        argFailed = true;
        break;
      }
      resolvedArgs.push(res.indices);
    }
    if (argFailed) continue;

    // Support broadcast across single-qubit registers if all args have equal length
    const broadcastLen = resolvedArgs[0].length;
    if (resolvedArgs.some((arr) => arr.length !== broadcastLen)) {
      errors.push({
        line: stmt.line,
        column: stmt.column,
        code: 'INVALID_ARITY',
        message: `Register size mismatch in arguments to "${gateName}".`,
      });
      continue;
    }

    for (let k = 0; k < broadcastLen; k += 1) {
      const opQubits = resolvedArgs.map((arr) => arr[k]);
      const unique = new Set(opQubits);
      if (unique.size !== opQubits.length) {
        errors.push({
          line: stmt.line,
          column: stmt.column,
          code: 'DUPLICATE_QUBIT',
          message: `Gate "${gateName}" cannot use the same qubit more than once.`,
        });
        continue;
      }
      opSeq += 1;
      rawOps.push({
        id: `op-${opSeq}`,
        gate: gateName,
        qubits: opQubits,
        angle,
        line: stmt.line,
      });
    }
  }

  if (totalQubits > MAX_QUBITS) {
    errors.push({
      line: 1,
      column: 1,
      code: 'CIRCUIT_TOO_LARGE',
      message: `Circuit declares ${totalQubits} qubits, exceeding the ${MAX_QUBITS}-qubit browser simulator limit.`,
    });
    return { ok: false, errors, detectedQubits: totalQubits };
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const effectiveQubits = totalQubits;
  const ops = assignSlices(rawOps, effectiveQubits);

  return {
    ok: true,
    circuit: {
      numQubits: effectiveQubits,
      numBits: totalBits,
      qubitRegister: primaryQubitReg,
      bitRegister: primaryBitReg,
      ops,
    },
  };
}
