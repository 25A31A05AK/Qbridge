import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { formatKet } from '../../engine/statevector';
import { type SliceSnapshot } from '../../engine/types';
import { formatAngle } from '../../ir/qasmSerializer';
import { GATE_SPECS, type CircuitIR, type CircuitOp, type GateName } from '../../ir/types';
import { cn } from '../../lib/cn';
import { Button, Pill } from '../ui/Primitives';

const PALETTE_GATES: GateName[] = [
  'h',
  'x',
  'y',
  'z',
  's',
  't',
  'rx',
  'ry',
  'rz',
  'p',
  'cx',
  'cz',
  'swap',
  'ccx',
  'measure',
];

const ANGLE_PRESETS = [
  { label: 'π/4', value: Math.PI / 4 },
  { label: 'π/3', value: Math.PI / 3 },
  { label: 'π/2', value: Math.PI / 2 },
  { label: 'π', value: Math.PI },
  { label: '-π/4', value: -Math.PI / 4 },
];

interface CircuitCanvasProps {
  circuit: CircuitIR;
  activeSliceIndex: number;
  totalSlices: number;
  isPlaying: boolean;
  onSelectSlice: (index: number) => void;
  onPlayToggle: () => void;
  onReset: () => void;
  onPlaceGate: (gate: GateName, qubits: number[], angle?: number, sliceIndex?: number) => void;
  onRemoveOp: (opId: string) => void;
  onClearCircuit: () => void;
  // Predict-then-Observe
  predictMode: boolean;
  onTogglePredictMode: () => void;
  revealedMaxSlice: number;
  onRevealSlice: (sliceIndex: number) => void;
  currentSnapshot: SliceSnapshot | null;
}

export function CircuitCanvas({
  circuit,
  activeSliceIndex,
  totalSlices,
  isPlaying,
  onSelectSlice,
  onPlayToggle,
  onReset,
  onPlaceGate,
  onRemoveOp,
  onClearCircuit,
  predictMode,
  onTogglePredictMode,
  revealedMaxSlice,
  onRevealSlice,
  currentSnapshot,
}: CircuitCanvasProps) {
  const [selectedGate, setSelectedGate] = useState<GateName | null>('h');
  const [angleRad, setAngleRad] = useState<number>(Math.PI / 2);
  const [focusedCell, setFocusedCell] = useState<{ qubit: number; slice: number }>({
    qubit: 0,
    slice: 0,
  });
  const [pendingWires, setPendingWires] = useState<{
    gate: GateName;
    slice: number;
    qubits: number[];
  } | null>(null);
  const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Predict-then-Observe state (basis state index -> percentage 0..100)
  const [predictions, setPredictions] = useState<Record<number, string>>({});
  const [comparedSlice, setComparedSlice] = useState<number | null>(null);

  useEffect(() => {
    setPendingWires(null);
  }, [circuit.ops, circuit.numQubits]);

  useEffect(() => {
    if (!predictMode) {
      setPredictions({});
      setComparedSlice(null);
    }
  }, [predictMode, circuit.numQubits]);

  const numQubits = Math.max(1, circuit.numQubits);
  const maxExistingSlice =
    circuit.ops.length > 0 ? Math.max(...circuit.ops.map((o) => o.slice)) : -1;
  const numColumns = Math.max(6, maxExistingSlice + 2);

  const cellOpMap = useMemo(() => {
    const map = new Map<string, CircuitOp>();
    for (const op of circuit.ops) {
      if (op.gate === 'barrier') {
        const targets =
          op.qubits.length > 0 ? op.qubits : Array.from({ length: numQubits }, (_, i) => i);
        for (const q of targets) {
          map.set(`${q}:${op.slice}`, op);
        }
      } else {
        for (const q of op.qubits) {
          map.set(`${q}:${op.slice}`, op);
        }
      }
    }
    return map;
  }, [circuit.ops, numQubits]);

  const handleCellAction = (qubit: number, slice: number, gateOverride?: GateName) => {
    const gate = gateOverride ?? selectedGate;
    if (!gate) return;
    const spec = GATE_SPECS[gate];

    if (spec.qubits <= 1) {
      onPlaceGate(
        gate,
        spec.qubits === 0 ? [] : [qubit],
        spec.hasAngle ? angleRad : undefined,
        slice,
      );
      setPendingWires(null);
      return;
    }

    // Multi-qubit gate staging (e.g. CX, CZ, SWAP, CCX)
    if (
      pendingWires &&
      pendingWires.gate === gate &&
      !pendingWires.qubits.includes(qubit)
    ) {
      const nextQubits = [...pendingWires.qubits, qubit];
      if (nextQubits.length >= spec.qubits) {
        onPlaceGate(gate, nextQubits, undefined, pendingWires.slice);
        setPendingWires(null);
      } else {
        setPendingWires({ ...pendingWires, qubits: nextQubits });
      }
      return;
    }

    setPendingWires({ gate, slice, qubits: [qubit] });
  };

  const moveFocus = (nextQubit: number, nextSlice: number) => {
    setFocusedCell({ qubit: nextQubit, slice: nextSlice });
    cellRefs.current[`${nextQubit}:${nextSlice}`]?.focus();
  };

  const handleGridKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    qubit: number,
    slice: number,
  ) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(Math.max(0, qubit - 1), slice);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(Math.min(numQubits - 1, qubit + 1), slice);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveFocus(qubit, Math.max(0, slice - 1));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveFocus(qubit, Math.min(numColumns - 1, slice + 1));
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      const existing = cellOpMap.get(`${qubit}:${slice}`);
      if (existing) onRemoveOp(existing.id);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setPendingWires(null);
    }
  };

  const isSliceHiddenByPredict =
    predictMode &&
    circuit.numQubits <= 3 &&
    activeSliceIndex > 0 &&
    activeSliceIndex > revealedMaxSlice;

  const basisCount = circuit.numQubits <= 3 ? 1 << circuit.numQubits : 0;

  return (
    <div className="qb-card p-4 space-y-4">
      {/* Gate Palette */}
      <div className="space-y-2.5 border-b border-white/10 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#C6C5D5]">
            Gate Palette (Drag or Select + Enter)
          </span>
          <div className="flex items-center gap-2">
            {circuit.numQubits <= 3 && (
              <button
                type="button"
                onClick={onTogglePredictMode}
                aria-pressed={predictMode}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  predictMode
                    ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF] qb-live-glow'
                    : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
                )}
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Predict-then-Observe: {predictMode ? 'ON' : 'OFF'}
              </button>
            )}
            <button
              type="button"
              onClick={onClearCircuit}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#09090B] px-2.5 py-1 text-xs text-[#A1A1AA] hover:text-rose-300 hover:border-rose-400/35"
              title="Clear all gates"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Quantum gate palette">
          {PALETTE_GATES.map((gate) => {
            const spec = GATE_SPECS[gate];
            const isSelected = selectedGate === gate;
            return (
              <button
                key={gate}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-qbridge-gate', gate);
                  setSelectedGate(gate);
                }}
                onClick={() => {
                  setSelectedGate(gate);
                  setPendingWires(null);
                }}
                aria-pressed={isSelected}
                title={`${spec.label}: ${spec.description}`}
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 text-xs font-mono font-medium transition-colors',
                  isSelected
                    ? 'border-[#00D2FF] bg-[#00D2FF]/15 text-[#00D2FF]'
                    : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:border-white/25 hover:text-white',
                )}
              >
                {spec.label}
              </button>
            );
          })}
        </div>

        {selectedGate && GATE_SPECS[selectedGate].hasAngle && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-[#A1A1AA]">
              Angle ({selectedGate.toUpperCase()}):
            </span>
            {ANGLE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setAngleRad(preset.value)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 font-mono transition-colors',
                  Math.abs(angleRad - preset.value) < 1e-4
                    ? 'border-[#818CF8] bg-[#818CF8]/20 text-white'
                    : 'border-white/10 bg-[#09090B] text-[#A1A1AA] hover:text-white',
                )}
              >
                {preset.label}
              </button>
            ))}
            <label className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
              <span>rad:</span>
              <input
                type="number"
                step="0.05"
                value={Number(angleRad.toFixed(4))}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setAngleRad(v);
                }}
                aria-label="Custom angle in radians"
                className="w-20 rounded-lg border border-white/10 bg-[#09090B] px-2 py-0.5 font-mono text-white"
              />
            </label>
          </div>
        )}

        {pendingWires && (
          <div
            role="status"
            className="rounded-xl border border-[#00D2FF]/35 bg-[#00D2FF]/10 px-3 py-2 text-xs text-[#00D2FF] flex items-center justify-between gap-2"
          >
            <span>
              Placing <strong>{GATE_SPECS[pendingWires.gate].label}</strong>: selected{' '}
              {pendingWires.qubits.map((q) => `q[${q}]`).join(', ')} — select{' '}
              {GATE_SPECS[pendingWires.gate].qubits - pendingWires.qubits.length} more wire(s).
            </span>
            <button
              type="button"
              onClick={() => setPendingWires(null)}
              className="underline hover:text-white"
            >
              Cancel (Esc)
            </button>
          </div>
        )}
      </div>

      {/* Circuit Grid */}
      {circuit.numQubits === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#09090B] p-6 text-center space-y-2">
          <p className="text-sm text-white font-medium">No qubits declared</p>
          <p className="text-xs text-[#A1A1AA]">
            Choose a lab from the Library or load an Empty 2q / 3q scratchpad to begin.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div
            role="grid"
            aria-label="Quantum circuit grid"
            className="min-w-[540px] space-y-2"
          >
            {Array.from({ length: numQubits }, (_, qIdx) => (
              <div
                key={qIdx}
                role="row"
                className="relative flex items-center gap-2"
              >
                {/* Qubit label */}
                <div className="w-16 shrink-0 text-xs font-mono text-[#C6C5D5] flex items-center justify-between pr-1">
                  <span>q[{qIdx}]</span>
                  <span className="text-[10px] text-[#A1A1AA]">|0⟩</span>
                </div>

                {/* Wire + Cells */}
                <div className="relative flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${numColumns}, minmax(52px, 1fr))` }}>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-white/15"
                  />
                  {Array.from({ length: numColumns }, (_, sIdx) => {
                    const op = cellOpMap.get(`${qIdx}:${sIdx}`);
                    const isFocused = focusedCell.qubit === qIdx && focusedCell.slice === sIdx;
                    const isActiveSlice = activeSliceIndex === sIdx + 1;
                    const isControl =
                      op &&
                      (op.gate === 'cx' || op.gate === 'cz' || op.gate === 'ccx') &&
                      op.qubits[op.qubits.length - 1] !== qIdx;
                    const isTarget =
                      op &&
                      (op.gate === 'cx' || op.gate === 'cz' || op.gate === 'ccx') &&
                      op.qubits[op.qubits.length - 1] === qIdx;
                    const isPendingHere =
                      pendingWires?.slice === sIdx && pendingWires.qubits.includes(qIdx);

                    return (
                      <button
                        key={sIdx}
                        ref={(el) => {
                          cellRefs.current[`${qIdx}:${sIdx}`] = el;
                        }}
                        type="button"
                        role="gridcell"
                        aria-label={
                          op
                            ? `q[${qIdx}] slice ${sIdx + 1}: ${op.gate.toUpperCase()} gate. Press Delete to remove.`
                            : `q[${qIdx}] slice ${sIdx + 1}: empty wire. Press Enter to place ${selectedGate ?? 'gate'}.`
                        }
                        onFocus={() => setFocusedCell({ qubit: qIdx, slice: sIdx })}
                        onKeyDown={(e) => handleGridKeyDown(e, qIdx, sIdx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const dropped = e.dataTransfer.getData(
                            'application/x-qbridge-gate',
                          ) as GateName;
                          if (dropped && dropped in GATE_SPECS) {
                            handleCellAction(qIdx, sIdx, dropped);
                          }
                        }}
                        onClick={() => {
                          if (op && !pendingWires) {
                            onSelectSlice(sIdx + 1);
                          } else {
                            handleCellAction(qIdx, sIdx);
                          }
                        }}
                        onContextMenu={(e) => {
                          if (op) {
                            e.preventDefault();
                            onRemoveOp(op.id);
                          }
                        }}
                        className={cn(
                          'relative z-10 h-11 rounded-lg border flex flex-col items-center justify-center text-xs font-mono transition-colors',
                          op
                            ? op.gate === 'barrier'
                              ? 'border-dashed border-white/25 bg-[#09090B]/90 text-[#A1A1AA]'
                              : isControl
                                ? 'border-[#818CF8]/60 bg-[#1E1F26] text-[#818CF8]'
                                : 'border-[#818CF8]/50 bg-[#1E1F26] text-white'
                            : isPendingHere
                              ? 'border-[#00D2FF] bg-[#00D2FF]/20 text-[#00D2FF]'
                              : 'border-white/5 bg-[#09090B]/70 text-transparent hover:border-white/25 hover:text-[#A1A1AA]',
                          isActiveSlice && 'ring-1 ring-[#00D2FF]/60',
                          isFocused && 'ring-2 ring-[#00D2FF]',
                        )}
                      >
                        {op ? (
                          op.gate === 'barrier' ? (
                            <span>║</span>
                          ) : isControl ? (
                            <span className="h-3 w-3 rounded-full bg-[#818CF8]" aria-hidden="true" />
                          ) : isTarget && op.gate === 'cx' ? (
                            <span className="text-base font-bold text-[#00D2FF]">⊕</span>
                          ) : isTarget && op.gate === 'ccx' ? (
                            <span className="text-base font-bold text-[#00D2FF]">⊕</span>
                          ) : (
                            <>
                              <span className="font-semibold leading-none">
                                {GATE_SPECS[op.gate].label}
                              </span>
                              {op.angle !== undefined && (
                                <span className="text-[9px] text-[#00D2FF] mt-0.5 leading-none">
                                  {formatAngle(op.angle)}
                                </span>
                              )}
                            </>
                          )
                        ) : (
                          <span>+</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
        <span>
          Keyboard: <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white">Arrows</kbd> move ·{' '}
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white">Enter</kbd> place ·{' '}
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white">Delete</kbd> remove · Right-click gate to delete
        </span>
      </div>

      {/* Slice Scrubber */}
      <div className="border-t border-white/10 pt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={onReset}
            aria-label="Reset to initial slice"
            disabled={activeSliceIndex === 0}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectSlice(Math.max(0, activeSliceIndex - 1))}
            aria-label="Step back one slice"
            disabled={activeSliceIndex <= 0}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant={isPlaying ? 'cyan' : 'primary'}
            size="sm"
            onClick={onPlayToggle}
            aria-label={isPlaying ? 'Pause slice playback' : 'Play slice playback'}
            disabled={totalSlices <= 1}
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Play
              </>
            )}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectSlice(Math.min(totalSlices - 1, activeSliceIndex + 1))}
            aria-label="Step forward one slice"
            disabled={activeSliceIndex >= totalSlices - 1}
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Slice timeline">
          {Array.from({ length: totalSlices }, (_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectSlice(idx)}
              className={cn(
                'h-7 min-w-[28px] rounded-full border px-2 text-xs font-mono transition-colors',
                activeSliceIndex === idx
                  ? 'border-[#00D2FF] bg-[#00D2FF]/20 text-[#00D2FF] qb-live-glow'
                  : 'border-white/10 bg-[#09090B] text-[#A1A1AA] hover:text-white',
              )}
              aria-current={activeSliceIndex === idx ? 'step' : undefined}
            >
              {idx}
            </button>
          ))}
        </div>
      </div>

      {/* Predict-then-Observe Prompt */}
      {predictMode && circuit.numQubits <= 3 && activeSliceIndex > 0 && (
        <div className="rounded-2xl border border-[#00D2FF]/35 bg-[#09090B] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Pill tone="cyan" live>
                Predict-then-Observe · Slice {activeSliceIndex}
              </Pill>
              <p className="text-xs text-[#C6C5D5] mt-1.5">
                {isSliceHiddenByPredict
                  ? 'Enter your predicted measurement probabilities (%) before revealing the quantum state.'
                  : 'Slice revealed — compare your prediction against the simulator output below.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const even = (100 / basisCount).toFixed(1);
                  const next: Record<number, string> = {};
                  for (let i = 0; i < basisCount; i += 1) next[i] = even;
                  setPredictions(next);
                }}
                className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-[#C6C5D5] hover:text-white"
              >
                Fill Uniform
              </button>
              {isSliceHiddenByPredict && (
                <Button
                  variant="cyan"
                  size="sm"
                  onClick={() => {
                    onRevealSlice(activeSliceIndex);
                    setComparedSlice(activeSliceIndex);
                  }}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Reveal & Compare
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Array.from({ length: basisCount }, (_, idx) => {
              const ket = formatKet(idx, circuit.numQubits);
              const predVal = predictions[idx] ?? '0';
              const actualPct = currentSnapshot
                ? (currentSnapshot.probabilities[idx] ?? 0) * 100
                : 0;
              const diff = actualPct - (Number(predVal) || 0);
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-white/10 bg-[#1A1B22] p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-white">{ket}</span>
                    {!isSliceHiddenByPredict && comparedSlice === activeSliceIndex && (
                      <span
                        className={cn(
                          'text-[11px]',
                          Math.abs(diff) <= 5 ? 'text-emerald-400' : 'text-amber-300',
                        )}
                      >
                        Actual {actualPct.toFixed(0)}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={5}
                      value={predVal}
                      aria-label={`Predicted probability percent for ${ket}`}
                      onChange={(e) =>
                        setPredictions((prev) => ({ ...prev, [idx]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#09090B] px-2 py-1 text-xs font-mono text-white"
                    />
                    <span className="text-xs text-[#A1A1AA]">%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
