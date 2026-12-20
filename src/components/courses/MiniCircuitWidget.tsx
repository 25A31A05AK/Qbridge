import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, RotateCcw } from 'lucide-react';
import { Link } from 'react-router';
import { extractAmplitudes, simulateSync } from '../../engine/statevector';
import { parseQasm } from '../../ir/qasmParser';
import { cn } from '../../lib/cn';
import { Button, Card, Pill } from '../ui/Primitives';

interface MiniCircuitWidgetProps {
  title: string;
  qasm: string;
  labLink?: string;
}

export function MiniCircuitWidget({ title, qasm, labLink }: MiniCircuitWidgetProps) {
  const parsed = useMemo(() => parseQasm(qasm), [qasm]);
  const sim = useMemo(
    () => (parsed.ok ? simulateSync(parsed.circuit) : null),
    [parsed],
  );
  const [sliceIndex, setSliceIndex] = useState(0);

  useEffect(() => {
    setSliceIndex(0);
  }, [qasm]);

  if (!sim || !parsed.ok) {
    return (
      <Card alt className="p-4 text-xs text-rose-300">
        Unable to parse embedded circuit snippet.
      </Card>
    );
  }

  const clampedIdx = Math.min(sliceIndex, sim.slices.length - 1);
  const snap = sim.slices[clampedIdx];
  const amps = extractAmplitudes(snap.statevector, sim.numQubits);

  return (
    <Card alt className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <Pill tone="cyan" live>
            Interactive Mini Circuit
          </Pill>
          <h3 className="text-lg text-white mt-2">{title}</h3>
        </div>
        {labLink && (
          <Link to={labLink}>
            <Button variant="secondary" size="sm">
              Open in Lab <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div className="space-y-2">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
            OpenQASM 3 Gates ({parsed.circuit.numQubits}q)
          </div>
          <pre className="rounded-xl border border-white/10 bg-[#09090B] p-3 font-mono text-xs text-[#C6C5D5] overflow-x-auto">
            <code>{qasm}</code>
          </pre>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSliceIndex(0)}
                disabled={clampedIdx === 0}
                aria-label="Reset mini circuit"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSliceIndex((prev) => Math.max(0, prev - 1))}
                disabled={clampedIdx === 0}
                aria-label="Previous slice"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  setSliceIndex((prev) => Math.min(sim.slices.length - 1, prev + 1))
                }
                disabled={clampedIdx >= sim.slices.length - 1}
              >
                Step
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
            <span className="text-xs font-mono text-[#00D2FF]">
              Slice {clampedIdx}/{sim.slices.length - 1}: {snap.label}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
            Live Amplitudes &amp; Phase
          </div>
          <div className="space-y-2">
            {amps.map((amp) => {
              const negPhase = Math.abs(amp.phaseDeg) > 150;
              return (
                <div
                  key={amp.index}
                  className="rounded-xl border border-white/10 bg-[#09090B] p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-white">{amp.ket}</span>
                    <span className="text-[#C6C5D5]">
                      |α|={amp.magnitude.toFixed(2)} · ∠{' '}
                      {amp.magnitude > 1e-4 ? `${amp.phaseDeg.toFixed(0)}°` : '—'}
                    </span>
                    <span className="text-[#00D2FF]">{(amp.probability * 100).toFixed(0)}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        negPhase ? 'bg-[#818CF8] qb-pattern-diagonal' : 'bg-[#00D2FF]',
                      )}
                      style={{ width: `${Math.min(100, amp.magnitude * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}
