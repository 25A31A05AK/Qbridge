import React, { Component, Suspense, lazy } from 'react';
import { type QubitBlochState } from '../../engine/types';
import { cn } from '../../lib/cn';
import { Pill } from '../ui/Primitives';

const LazyBlochCanvas3D = lazy(() => import('./BlochCanvas3D'));

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function BlochSphereFallback2D({ bloch }: { bloch: QubitBlochState }) {
  const cx = 64;
  const cy = 64;
  const r = 46;
  const px = cx + (bloch.x * 0.85 + bloch.y * 0.35) * r;
  const py = cy - bloch.z * r;
  const purityR = Math.max(4, bloch.length * r);

  return (
    <svg
      viewBox="0 0 128 128"
      className="h-36 w-36 mx-auto"
      role="img"
      aria-label={`Bloch projection for q[${bloch.qubit}]: x=${bloch.x.toFixed(2)}, y=${bloch.y.toFixed(2)}, z=${bloch.z.toFixed(2)}`}
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(129,140,248,0.35)" strokeWidth="1.5" />
      <ellipse cx={cx} cy={cy} rx={r} ry={14} fill="none" stroke="rgba(255,255,255,0.2)" strokeDasharray="3 3" />
      {bloch.isEntangled && (
        <circle
          cx={cx}
          cy={cy}
          r={purityR}
          fill="rgba(245,158,11,0.12)"
          stroke="#F59E0B"
          strokeDasharray="3 2"
        />
      )}
      <line x1={cx} y1={cy - r - 6} x2={cx} y2={cy + r + 6} stroke="rgba(255,255,255,0.18)" />
      <line x1={cx - r - 6} y1={cy} x2={cx + r + 6} y2={cy} stroke="rgba(255,255,255,0.18)" />
      <text x={cx} y={12} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontFamily="monospace">
        |0⟩
      </text>
      <text x={cx} y={123} textAnchor="middle" fill="#A1A1AA" fontSize="10" fontFamily="monospace">
        |1⟩
      </text>
      <line
        x1={cx}
        y1={cy}
        x2={px}
        y2={py}
        stroke={bloch.isEntangled ? '#F59E0B' : '#00D2FF'}
        strokeWidth="2.5"
      />
      <circle cx={px} cy={py} r={4} fill={bloch.isEntangled ? '#F59E0B' : '#00D2FF'} />
    </svg>
  );
}

let cachedWebGLSupport: boolean | null = null;

function detectWebGLSupport(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (typeof document === 'undefined') {
    cachedWebGLSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    cachedWebGLSupport = Boolean(gl);
    if (gl && 'getExtension' in gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    cachedWebGLSupport = false;
  }
  return cachedWebGLSupport;
}

export function BlochSphereCard({
  bloch,
  use3D = true,
}: {
  bloch: QubitBlochState;
  use3D?: boolean;
}) {
  const canUseWebGL = use3D && detectWebGLSupport();

  return (
    <div
      className={cn(
        'rounded-2xl border p-3.5 space-y-2',
        bloch.isEntangled
          ? 'border-amber-400/35 bg-[#18181B]'
          : 'border-white/10 bg-[#09090B]',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono font-semibold text-white">q[{bloch.qubit}]</span>
        {bloch.isEntangled ? (
          <Pill tone="warning" className="px-2 py-0.5 text-[10px]">
            Entangled · |r|={bloch.length.toFixed(2)}
          </Pill>
        ) : (
          <Pill tone="cyan" className="px-2 py-0.5 text-[10px]">
            Pure · |r|={bloch.length.toFixed(2)}
          </Pill>
        )}
      </div>

      <div className="relative h-40 w-full rounded-xl bg-[#000000]/70 border border-white/5 overflow-hidden flex items-center justify-center">
        {canUseWebGL && (
          <>
            <span className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-10 text-[10px] font-mono text-white/80 bg-black/60 px-1 rounded">
              |0⟩
            </span>
            <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-10 text-[10px] font-mono text-[#A1A1AA] bg-black/60 px-1 rounded">
              |1⟩
            </span>
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 z-10 text-[10px] font-mono text-[#C6C5D5] bg-black/60 px-1 rounded">
              |+⟩
            </span>
          </>
        )}
        {canUseWebGL ? (
          <WebGLErrorBoundary fallback={<BlochSphereFallback2D bloch={bloch} />}>
            <Suspense fallback={<BlochSphereFallback2D bloch={bloch} />}>
              <LazyBlochCanvas3D bloch={bloch} />
            </Suspense>
          </WebGLErrorBoundary>
        ) : (
          <BlochSphereFallback2D bloch={bloch} />
        )}
      </div>

      <div className="grid grid-cols-3 gap-1 text-[11px] font-mono text-[#C6C5D5] text-center">
        <div className="rounded bg-white/5 py-1">x {bloch.x.toFixed(2)}</div>
        <div className="rounded bg-white/5 py-1">y {bloch.y.toFixed(2)}</div>
        <div className="rounded bg-white/5 py-1">z {bloch.z.toFixed(2)}</div>
      </div>
      <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
        <span>Purity: {bloch.purity.toFixed(2)}</span>
        <span>{bloch.isEntangled ? 'Sphere shrunk (mixed)' : 'Surface pure state'}</span>
      </div>
    </div>
  );
}
