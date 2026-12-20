import { useMemo, useState } from 'react';
import { EyeOff } from 'lucide-react';
import { extractAmplitudes } from '../../engine/statevector';
import { type SliceSnapshot } from '../../engine/types';
import { cn } from '../../lib/cn';
import { Pill, Skeleton } from '../ui/Primitives';
import { BlochSphereCard } from './BlochSphere3D';

type InspectorTab = 'amplitudes' | 'phase' | 'bloch' | 'probabilities';

interface StateInspectorProps {
  snapshot: SliceSnapshot | null;
  numQubits: number;
  isLoading: boolean;
  isHiddenByPredict: boolean;
}

function phaseCategory(deg: number): {
  label: string;
  patternClass: string;
  barColor: string;
} {
  const absDeg = Math.abs(deg);
  if (absDeg < 15) {
    return { label: '0° (+)', patternClass: '', barColor: 'bg-[#00D2FF]' };
  }
  if (absDeg > 150) {
    return {
      label: '±180° (−)',
      patternClass: 'qb-pattern-diagonal',
      barColor: 'bg-[#818CF8]',
    };
  }
  return {
    label: `${deg >= 0 ? '+' : ''}${deg.toFixed(0)}° (∠)`,
    patternClass: 'qb-pattern-dots',
    barColor: 'bg-[#0EA5E9]',
  };
}

export function StateInspector({
  snapshot,
  numQubits,
  isLoading,
  isHiddenByPredict,
}: StateInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('amplitudes');

  const amplitudes = useMemo(() => {
    if (!snapshot || numQubits <= 0) return [];
    const all = extractAmplitudes(snapshot.statevector, numQubits);
    if (all.length <= 16) return all;
    // For larger registers (4..12 qubits), show significant amplitudes first, capped at 32 rows
    const nonZero = all.filter((a) => a.probability > 1e-6);
    if (nonZero.length > 0 && nonZero.length <= 32) return nonZero;
    return (nonZero.length > 0 ? nonZero : all).slice(0, 32);
  }, [snapshot, numQubits]);

  const tabs: Array<{ id: InspectorTab; label: string }> = [
    { id: 'amplitudes', label: 'Amplitudes' },
    { id: 'phase', label: 'Phase Wheels' },
    { id: 'bloch', label: 'Bloch Spheres' },
    { id: 'probabilities', label: 'Probabilities' },
  ];

  return (
    <section aria-label="Quantum state inspector" className="qb-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <h2 className="text-lg text-white">State Inspector</h2>
          <p className="text-xs text-[#A1A1AA]">
            {snapshot ? `Slice ${snapshot.sliceIndex}: ${snapshot.label}` : 'Awaiting simulation'}
          </p>
        </div>
        {snapshot && (
          <Pill tone="cyan" live>
            {numQubits} qubit{numQubits === 1 ? '' : 's'}
          </Pill>
        )}
      </div>

      <div role="tablist" aria-label="State inspector views" className="flex flex-wrap gap-1.5">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap',
              tab === item.id
                ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF]'
                : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2.5" aria-busy="true">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : isHiddenByPredict ? (
        <div className="rounded-2xl border border-[#00D2FF]/30 bg-[#09090B] p-8 text-center space-y-2">
          <EyeOff className="h-6 w-6 text-[#00D2FF] mx-auto" aria-hidden="true" />
          <h3 className="text-base text-white">State hidden for prediction</h3>
          <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
            Enter your predicted probabilities in the Predict-then-Observe panel and click{' '}
            <strong>Reveal &amp; Compare</strong> to inspect amplitudes, phases, and Bloch vectors.
          </p>
        </div>
      ) : !snapshot || numQubits <= 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#09090B] p-6 text-center text-xs text-[#A1A1AA]">
          No quantum state to inspect yet.
        </div>
      ) : (
        <div role="tabpanel">
          {tab === 'amplitudes' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                <span>Basis |qₙ…q₀⟩ · Magnitude |α| · Phase ∠</span>
                <span>Solid: ~0° · Dots: ±90° · Stripes: ±180°</span>
              </div>
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {amplitudes.map((amp) => {
                  const phaseInfo = phaseCategory(amp.phaseDeg);
                  const magPct = Math.min(100, amp.magnitude * 100);
                  return (
                    <div
                      key={amp.index}
                      className="rounded-xl border border-white/10 bg-[#09090B] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono">
                        <div className="flex items-center gap-2">
                          <span className="text-white font-semibold">{amp.ket}</span>
                          <span className="text-[#A1A1AA]">
                            {amp.re >= 0 ? '' : '−'}
                            {Math.abs(amp.re).toFixed(3)} {amp.im >= 0 ? '+' : '−'}{' '}
                            {Math.abs(amp.im).toFixed(3)}i
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-[#C6C5D5]">
                            {amp.magnitude > 1e-4 ? `∠ ${phaseInfo.label}` : '∠ —'}
                          </span>
                          <span className="text-[#00D2FF] w-12 text-right">
                            {(amp.probability * 100).toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-white/5 overflow-hidden border border-white/5">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-300',
                            phaseInfo.barColor,
                            phaseInfo.patternClass,
                          )}
                          style={{ width: `${magPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'phase' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-[390px] overflow-y-auto pr-1">
              {amplitudes.slice(0, 16).map((amp) => {
                const radius = 26;
                const len = Math.max(4, amp.magnitude * radius);
                // SVG angles: 0 rad points right (+x), positive phase counter-clockwise (-y in SVG)
                const tipX = 36 + len * Math.cos(amp.phaseRad);
                const tipY = 36 - len * Math.sin(amp.phaseRad);
                return (
                  <div
                    key={amp.index}
                    className="rounded-xl border border-white/10 bg-[#09090B] p-2.5 flex flex-col items-center gap-1"
                  >
                    <span className="text-xs font-mono font-semibold text-white">{amp.ket}</span>
                    <svg
                      viewBox="0 0 72 72"
                      className="h-16 w-16"
                      role="img"
                      aria-label={`${amp.ket} magnitude ${amp.magnitude.toFixed(2)}, phase ${amp.phaseDeg.toFixed(0)} degrees`}
                    >
                      <circle
                        cx={36}
                        cy={36}
                        r={radius}
                        fill="rgba(255,255,255,0.03)"
                        stroke="rgba(255,255,255,0.14)"
                      />
                      <line x1={8} y1={36} x2={64} y2={36} stroke="rgba(255,255,255,0.1)" />
                      <line x1={36} y1={8} x2={36} y2={64} stroke="rgba(255,255,255,0.1)" />
                      {amp.magnitude > 1e-4 && (
                        <>
                          <line
                            x1={36}
                            y1={36}
                            x2={tipX}
                            y2={tipY}
                            stroke={Math.abs(amp.phaseDeg) > 120 ? '#818CF8' : '#00D2FF'}
                            strokeWidth="2.5"
                          />
                          <circle
                            cx={tipX}
                            cy={tipY}
                            r={3}
                            fill={Math.abs(amp.phaseDeg) > 120 ? '#818CF8' : '#00D2FF'}
                          />
                        </>
                      )}
                    </svg>
                    <span className="text-[11px] font-mono text-[#C6C5D5]">
                      {amp.magnitude > 1e-4 ? `${amp.phaseDeg.toFixed(0)}°` : '0.00'}
                    </span>
                    <span className="text-[10px] font-mono text-[#A1A1AA]">
                      |α|={amp.magnitude.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'bloch' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {snapshot.bloch.map((bloch, idx) => (
                <BlochSphereCard
                  key={bloch.qubit}
                  bloch={bloch}
                  use3D={idx < 4}
                />
              ))}
            </div>
          )}

          {tab === 'probabilities' && (
            <div className="space-y-2.5 max-h-[390px] overflow-y-auto pr-1">
              <div className="text-[11px] text-[#A1A1AA]">
                Measurement outcome probabilities P(k) = |αₖ|² (little-endian ket notation)
              </div>
              {amplitudes.map((amp) => {
                const pct = amp.probability * 100;
                return (
                  <div key={amp.index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-white">{amp.ket}</span>
                      <span className="text-[#00D2FF]">{pct.toFixed(2)}%</span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-[#09090B] border border-white/10 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          pct > 45 ? 'bg-[#00D2FF]' : 'bg-[#818CF8]',
                        )}
                        style={{ width: `${Math.max(pct > 0.1 ? 1.5 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
