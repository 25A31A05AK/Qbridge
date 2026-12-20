import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Atom,
  Clock,
  Compass,
  Cpu,
  Pause,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react';
import { Link } from 'react-router';
import { HomeAIAgentSection } from '../components/agent/QuantumGuideAgent';
import { BlochSphereCard } from '../components/lab/BlochSphere3D';
import { StateInspector } from '../components/lab/StateInspector';
import { Button, Card, Pill, Skeleton } from '../components/ui/Primitives';
import { SAMPLE_COURSES } from '../data/courses';
import { LAB_DEFINITIONS } from '../data/labs';
import { extractAmplitudes, simulateSync } from '../engine/statevector';
import { parseQasm } from '../ir/qasmParser';
import { cn } from '../lib/cn';

const HERO_QASM = [
  'OPENQASM 3.0;',
  'qubit[2] q;',
  'ry(pi/3) q[0];',
  's q[0];',
  'h q[0];',
  'cx q[0], q[1];',
].join('\n');

const PREVIEW_QASM = LAB_DEFINITIONS.find((l) => l.id === 'grover-2q')!.referenceQasm;

const COURSE_ICONS = [Atom, Compass, Search];
const LazyMonacoEditor = lazy(() => import('@monaco-editor/react'));

export function HomePage() {
  const prefersReducedMotion = useReducedMotion();

  // Real engine simulation for the Hero live circuit
  const heroSim = useMemo(() => {
    const parsed = parseQasm(HERO_QASM);
    return parsed.ok ? simulateSync(parsed.circuit) : null;
  }, []);

  const [heroSlice, setHeroSlice] = useState(1);
  const [heroAutoPlay, setHeroAutoPlay] = useState(!prefersReducedMotion);

  useEffect(() => {
    if (prefersReducedMotion) {
      setHeroAutoPlay(false);
    }
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!heroAutoPlay || !heroSim || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setHeroSlice((prev) => (prev + 1) % heroSim.slices.length);
    }, 1700);
    return () => window.clearInterval(timer);
  }, [heroAutoPlay, heroSim, prefersReducedMotion]);

  // Real engine simulation for the interactive Lab Preview
  const previewSim = useMemo(() => {
    const parsed = parseQasm(PREVIEW_QASM);
    return parsed.ok ? simulateSync(parsed.circuit) : null;
  }, []);
  const [previewSlice, setPreviewSlice] = useState(0);

  const heroSnapshot = heroSim ? heroSim.slices[heroSlice % heroSim.slices.length] : null;
  const heroAmps = useMemo(
    () => (heroSnapshot ? extractAmplitudes(heroSnapshot.statevector, 2) : []),
    [heroSnapshot],
  );

  const previewSnapshot = previewSim
    ? previewSim.slices[Math.min(previewSlice, previewSim.slices.length - 1)]
    : null;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 space-y-24">
      {/* 1. Hero Split Layout */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-6 space-y-6"
        >
          <Pill tone="cyan" live>
            Interactive Quantum Algorithm Learning
          </Pill>
          <h1 className="text-4xl sm:text-5xl lg:text-[56px] text-white leading-[1.06]">
            See why your quantum circuit fails.
          </h1>
          <p className="text-base sm:text-lg text-[#C6C5D5] max-w-xl leading-relaxed">
            Step through OpenQASM 3 circuits gate by gate, watch complex amplitudes and phase
            interfere in real time, and get Socratic hints instead of spoiled answers.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/courses">
              <Button variant="primary" size="lg">
                Explore Courses
              </Button>
            </Link>
            <Link to="/lab">
              <Button variant="secondary" size="lg">
                Launch Lab <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </motion.div>

        {/* Right side: live engine-driven visualization */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="lg:col-span-6"
        >
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
                <span className="text-sm font-semibold text-white">
                  Live Statevector Engine
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Pill tone="cyan" live={heroAutoPlay}>
                  {heroSnapshot ? `Slice ${heroSnapshot.sliceIndex}: ${heroSnapshot.label}` : 'Ready'}
                </Pill>
                <button
                  type="button"
                  onClick={() => setHeroAutoPlay((prev) => !prev)}
                  aria-label={heroAutoPlay ? 'Pause hero visualization' : 'Play hero visualization'}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white"
                >
                  {heroAutoPlay ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {heroSim && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Hero circuit slices">
                {heroSim.slices.map((s) => (
                  <button
                    key={s.sliceIndex}
                    type="button"
                    onClick={() => {
                      setHeroAutoPlay(false);
                      setHeroSlice(s.sliceIndex);
                    }}
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-[11px] font-mono transition-colors',
                      heroSlice === s.sliceIndex
                        ? 'border-[#00D2FF]/60 bg-[#00D2FF]/15 text-[#00D2FF]'
                        : 'border-white/10 bg-[#09090B] text-[#A1A1AA] hover:text-white',
                    )}
                  >
                    {s.sliceIndex === 0 ? '|00⟩' : s.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-6 space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                  Basis Amplitudes &amp; Phase
                </div>
                {heroAmps.map((amp) => {
                  const neg = Math.abs(amp.phaseDeg) > 120;
                  return (
                    <div
                      key={amp.index}
                      className="rounded-xl border border-white/10 bg-[#09090B] p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-white">{amp.ket}</span>
                        <span className="text-[#C6C5D5]">
                          {amp.magnitude > 1e-4 ? `∠ ${amp.phaseDeg.toFixed(0)}°` : '∠ —'}
                        </span>
                        <span className="text-[#00D2FF]">
                          {(amp.probability * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-300',
                            neg ? 'bg-[#818CF8] qb-pattern-diagonal' : 'bg-[#00D2FF]',
                          )}
                          style={{ width: `${Math.min(100, amp.magnitude * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="sm:col-span-6">
                {heroSnapshot && heroSnapshot.bloch[0] && (
                  <BlochSphereCard bloch={heroSnapshot.bloch[0]} use3D />
                )}
              </div>
            </div>
          </Card>
        </motion.div>
      </section>

      {/* 2. Course Cards (3) */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Pill tone="indigo">Structured Curriculum</Pill>
            <h2 className="text-3xl sm:text-4xl text-white">Core Quantum Modules</h2>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#00D2FF] hover:underline"
          >
            Browse all courses <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SAMPLE_COURSES.map((course, idx) => {
            const Icon = COURSE_ICONS[idx % COURSE_ICONS.length];
            return (
              <Card key={course.id} interactive className="p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[#00D2FF]">
                      MODULE {course.moduleNumber}
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#09090B] text-[#00D2FF]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl text-white">{course.title}</h3>
                    <p className="text-sm text-[#A1A1AA] leading-relaxed">
                      {course.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {course.topics.map((topic) => (
                      <Pill key={topic} tone="neutral" className="px-2.5 py-0.5 text-[11px]">
                        {topic}
                      </Pill>
                    ))}
                  </div>
                </div>

                <div className="border-t border-white/10 pt-4 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#C6C5D5]">
                    <Clock className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
                    {course.duration}
                  </span>
                  <Link to={`/courses/${course.id}`}>
                    <Button variant="primary" size="sm">
                      Start Module
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 3. Interactive Lab Preview */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Pill tone="cyan">Interactive Lab Preview</Pill>
            <h2 className="text-3xl sm:text-4xl text-white">
              Step from OpenQASM 3 to Quantum State
            </h2>
            <p className="text-sm text-[#A1A1AA] max-w-2xl">
              Click <strong>Step</strong> below to advance Grover&apos;s 2-qubit search through the
              real Web Worker statevector simulator.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPreviewSlice(0)}
              disabled={previewSlice === 0}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </Button>
            <Button
              variant="cyan"
              size="sm"
              onClick={() =>
                setPreviewSlice((prev) =>
                  previewSim ? (prev + 1) % previewSim.slices.length : 0,
                )
              }
            >
              Step ({previewSlice}/{previewSim ? previewSim.slices.length - 1 : 0})
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-6 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#00D2FF]">grover-2q.qasm (Read-only)</span>
              <Link to="/lab?lab=grover-2q" className="text-[#C6C5D5] hover:text-white underline">
                Edit in Full Lab
              </Link>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#09090B] overflow-hidden">
              <Suspense fallback={<Skeleton className="h-[340px] w-full" />}>
                <LazyMonacoEditor
                  height="340px"
                  defaultLanguage="cpp"
                  theme="vs-dark"
                  value={PREVIEW_QASM}
                  loading={<Skeleton className="h-[340px] w-full" />}
                  options={{
                    readOnly: true,
                    minimap: { enabled: false },
                    fontSize: 12,
                    fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                    scrollBeyondLastLine: false,
                    lineNumbers: 'on',
                    automaticLayout: true,
                    domReadOnly: true,
                  }}
                />
              </Suspense>
            </div>
          </Card>

          <div className="lg:col-span-6">
            <StateInspector
              snapshot={previewSnapshot}
              numQubits={2}
              isLoading={false}
              isHiddenByPredict={false}
            />
          </div>
        </div>
      </section>

      {/* 4. Free AI Learning Agent */}
      <HomeAIAgentSection />
    </div>
  );
}
