import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AlertTriangle, BookmarkPlus, Bot, Cpu, RotateCcw, Save } from 'lucide-react';
import { BottomWorkspace, type BottomTab } from '../components/lab/BottomWorkspace';
import { CircuitCanvas } from '../components/lab/CircuitCanvas';
import { LabLibrarySidebar } from '../components/lab/LabLibrarySidebar';
import { StateInspector } from '../components/lab/StateInspector';
import { Button, Card, Pill } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import { getCompiledReferenceLab, LAB_DEFINITIONS, type LabDefinition } from '../data/labs';
import { generateSecureId } from '../lib/secureRandom';
import {
  grantAchievement,
  insertSimulationRun,
  upsertProject,
} from '../services/supabaseDataService';
import { diagnoseCircuit } from '../diagnosis/classifier';
import { type DiagnosisFinding } from '../diagnosis/types';
import { createSimulatorEngine } from '../engine/simulator';
import { type SimulationResult } from '../engine/types';
import { assignSlices, groupCircuitSlices, parseQasm } from '../ir/qasmParser';
import { serializeQasm } from '../ir/qasmSerializer';
import { generateQiskitCode } from '../ir/qiskitGenerator';
import {
  MAX_QUBITS,
  type CircuitIR,
  type CircuitOp,
  type GateName,
  type QasmDiagnostic,
} from '../ir/types';

function loadInitialLab(labIdParam: string | null, variantParam: string | null): {
  lab: LabDefinition;
  variant: 'reference' | 'broken';
  qasm: string;
  circuit: CircuitIR;
} {
  const lab = LAB_DEFINITIONS.find((l) => l.id === labIdParam) ?? LAB_DEFINITIONS[0];
  const variant = variantParam === 'broken' ? 'broken' : 'reference';
  const qasm = variant === 'broken' ? lab.brokenQasm : lab.referenceQasm;
  const parsed = parseQasm(qasm);
  const circuit: CircuitIR = parsed.ok
    ? parsed.circuit
    : { numQubits: lab.numQubits, numBits: lab.numQubits, qubitRegister: 'q', bitRegister: 'c', ops: [] };
  return { lab, variant, qasm, circuit };
}

export function LabPage() {
  const [searchParams] = useSearchParams();
  const initial = useMemo(
    () => loadInitialLab(searchParams.get('lab'), searchParams.get('variant')),
    // Only evaluate initial URL parameters on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeLabId, setActiveLabId] = useState<string>(initial.lab.id);
  const [activeVariant, setActiveVariant] = useState<'reference' | 'broken' | 'custom'>(
    initial.variant,
  );
  const [qasmSource, setQasmSource] = useState<string>(initial.qasm);
  const [circuit, setCircuit] = useState<CircuitIR>(initial.circuit);
  const [parseErrors, setParseErrors] = useState<QasmDiagnostic[]>([]);
  const [tooLargeQubits, setTooLargeQubits] = useState<number | null>(null);

  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [activeSliceIndex, setActiveSliceIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Predict-then-Observe
  const [predictMode, setPredictMode] = useState<boolean>(false);
  const [revealedMaxSlice, setRevealedMaxSlice] = useState<number>(0);
  const [bottomTab, setBottomTab] = useState<BottomTab>('qasm');

  const { pushToast } = useToast();
  const { user, isAuthenticated } = useAuth();
  const [savingDb, setSavingDb] = useState(false);
  const engineRef = useRef<ReturnType<typeof createSimulatorEngine> | null>(null);
  const jobCounterRef = useRef(0);

  useEffect(() => {
    const engine = createSimulatorEngine();
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Run Web Worker simulation whenever valid CircuitIR changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (tooLargeQubits !== null) return;

    const jobId = ++jobCounterRef.current;
    setIsSimulating(true);

    engine
      .simulate(circuit)
      .then((res) => {
        if (jobCounterRef.current !== jobId) return;
        setSimResult(res);
        setIsSimulating(false);
        setActiveSliceIndex((prev) => {
          const maxIdx = Math.max(0, res.slices.length - 1);
          return prev > maxIdx ? maxIdx : prev;
        });
      })
      .catch((err) => {
        if (jobCounterRef.current !== jobId) return;
        setIsSimulating(false);
        pushToast({
          title: 'Simulation error',
          description: err instanceof Error ? err.message : 'Unable to simulate circuit',
          tone: 'error',
        });
      });
  }, [circuit, tooLargeQubits, pushToast]);

  // Slice playback loop
  useEffect(() => {
    if (!isPlaying || !simResult) return;
    if (activeSliceIndex >= simResult.slices.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveSliceIndex((prev) => Math.min(simResult.slices.length - 1, prev + 1));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeSliceIndex, simResult]);

  const activeLab = useMemo(
    () => LAB_DEFINITIONS.find((l) => l.id === activeLabId) ?? null,
    [activeLabId],
  );

  const qiskitCode = useMemo(() => generateQiskitCode(circuit), [circuit]);

  const finding: DiagnosisFinding | null = useMemo(() => {
    if (!simResult || !activeLab || activeVariant === 'custom' || tooLargeQubits !== null) {
      return null;
    }
    const compiled = getCompiledReferenceLab(activeLab.id);
    if (!compiled) return null;
    return diagnoseCircuit(
      circuit,
      simResult,
      compiled.referenceCircuit,
      compiled.referenceSim,
      compiled.lab.diagnosisContext,
    );
  }, [simResult, activeLab, activeVariant, circuit, tooLargeQubits]);

  const applyCircuitEdit = useCallback((nextCircuit: CircuitIR) => {
    setCircuit(nextCircuit);
    setQasmSource(serializeQasm(nextCircuit));
    setParseErrors([]);
    setTooLargeQubits(null);
  }, []);

  const handleSelectLab = (lab: LabDefinition, variant: 'reference' | 'broken') => {
    const qasm = variant === 'broken' ? lab.brokenQasm : lab.referenceQasm;
    const parsed = parseQasm(qasm);
    setActiveLabId(lab.id);
    setActiveVariant(variant);
    setQasmSource(qasm);
    setIsPlaying(false);
    setRevealedMaxSlice(0);
    setTooLargeQubits(null);
    if (parsed.ok) {
      setCircuit(parsed.circuit);
      setParseErrors([]);
      // Start on final slice for Broken variants so learners immediately see the state & diagnosis
      const sliceCount = groupCircuitSlices(parsed.circuit).length;
      setActiveSliceIndex(variant === 'broken' ? sliceCount : 0);
    }
    pushToast({
      title: `Loaded ${lab.title}`,
      description: variant === 'broken' ? lab.brokenLabel : 'Reference trajectory',
      tone: 'info',
    });
  };

  const handleLoadBlank = (numQubits: number) => {
    const blankQasm = [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      `qubit[${numQubits}] q;`,
      `bit[${numQubits}] c;`,
    ].join('\n');
    const parsed = parseQasm(blankQasm);
    setActiveLabId('custom');
    setActiveVariant('custom');
    setQasmSource(blankQasm);
    setIsPlaying(false);
    setActiveSliceIndex(0);
    setRevealedMaxSlice(0);
    setTooLargeQubits(null);
    setParseErrors([]);
    if (parsed.ok) setCircuit(parsed.circuit);
  };

  const handleLoadTooLargeTest = () => {
    const qasm13 = [
      'OPENQASM 3.0;',
      'include "stdgates.inc";',
      'qubit[13] q;',
      'h q[0];',
    ].join('\n');
    handleQasmChange(qasm13);
  };

  const handleQasmChange = (nextSource: string) => {
    setQasmSource(nextSource);
    const parsed = parseQasm(nextSource);
    if (parsed.ok) {
      setCircuit(parsed.circuit);
      setParseErrors([]);
      setTooLargeQubits(null);
    } else {
      setParseErrors(parsed.errors);
      const tooLarge = parsed.errors.find((e) => e.code === 'CIRCUIT_TOO_LARGE');
      if (tooLarge) {
        setTooLargeQubits(parsed.detectedQubits ?? MAX_QUBITS + 1);
      } else {
        setTooLargeQubits(null);
      }
    }
  };

  const handlePlaceGate = (
    gate: GateName,
    qubits: number[],
    angle?: number,
    sliceIndex?: number,
  ) => {
    const newOp: Omit<CircuitOp, 'slice'> & { requestedSlice: number } = {
      id: generateSecureId('op', 16),
      gate,
      qubits,
      cbit: gate === 'measure' ? qubits[0] : undefined,
      angle,
      requestedSlice: sliceIndex ?? 0,
    };

    // Insert in slice order so assignSlices keeps user intent cleanly
    const combined = [
      ...circuit.ops.map((o) => ({ op: o, order: o.slice })),
      { op: newOp, order: newOp.requestedSlice },
    ]
      .sort((a, b) => a.order - b.order)
      .map(({ op }) => ({
        id: op.id,
        gate: op.gate,
        qubits: op.qubits,
        cbit: op.cbit,
        angle: op.angle,
      }));

    const scheduled = assignSlices(combined, circuit.numQubits);
    applyCircuitEdit({ ...circuit, ops: scheduled });
    setActiveSliceIndex((prev) => Math.max(prev, 1));
  };

  const handleRemoveOp = (opId: string) => {
    const remaining = circuit.ops
      .filter((op) => op.id !== opId)
      .map((op) => ({
        id: op.id,
        gate: op.gate,
        qubits: op.qubits,
        cbit: op.cbit,
        angle: op.angle,
      }));
    const scheduled = assignSlices(remaining, circuit.numQubits);
    applyCircuitEdit({ ...circuit, ops: scheduled });
  };

  const handleClearCircuit = () => {
    applyCircuitEdit({ ...circuit, ops: [] });
    setActiveSliceIndex(0);
    setIsPlaying(false);
  };

  const handleSaveProject = async () => {
    if (!isAuthenticated || !user || savingDb) return;
    setSavingDb(true);
    try {
      const title =
        activeLab && activeVariant !== 'custom'
          ? `${activeLab.title} (${activeVariant})`
          : `Custom ${circuit.numQubits}q Circuit`;
      await upsertProject(user.id, {
        title,
        description: activeLab?.goal ?? 'Saved from Quantum Lab',
        stack: {
          qasm: qasmSource,
          numQubits: circuit.numQubits,
          labId: activeLabId,
        },
        visibility: 'private',
      });
      pushToast({ title: 'Project saved to Supabase', description: title, tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Unable to save project',
        description: err instanceof Error ? err.message : 'Database request failed.',
        tone: 'error',
      });
    } finally {
      setSavingDb(false);
    }
  };

  const handleSaveRun = async () => {
    if (!isAuthenticated || !user || !simResult || savingDb) return;
    setSavingDb(true);
    try {
      const status =
        finding?.bugClass === 'match'
          ? 'completed'
          : finding?.severity === 'error'
            ? 'diagnosed'
            : 'completed';
      await insertSimulationRun(user.id, {
        scenario_id: activeLabId,
        configuration: {
          numQubits: circuit.numQubits,
          variant: activeVariant,
          qasm: qasmSource,
        },
        result: {
          slices: simResult.slices.length,
          durationMs: simResult.durationMs,
          bugClass: finding?.bugClass ?? 'custom',
          fidelity: finding?.finalFidelity ?? 1,
        },
        status,
      });
      if (finding?.bugClass === 'match' && activeLab) {
        await grantAchievement(user.id, `lab-verified-${activeLab.id}`);
      }
      pushToast({ title: 'Simulation run recorded', tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Unable to save run',
        description: err instanceof Error ? err.message : 'Database request failed.',
        tone: 'error',
      });
    } finally {
      setSavingDb(false);
    }
  };

  const currentSnapshot =
    simResult && simResult.slices.length > 0
      ? simResult.slices[Math.min(activeSliceIndex, simResult.slices.length - 1)]
      : null;

  const isHiddenByPredict =
    predictMode &&
    circuit.numQubits <= 3 &&
    activeSliceIndex > 0 &&
    activeSliceIndex > revealedMaxSlice;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 space-y-5">
      {/* Lab Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="cyan" live>
              Quantum Lab
            </Pill>
            {activeLab && activeVariant !== 'custom' && (
              <Pill tone={activeVariant === 'broken' ? 'warning' : 'indigo'}>
                {activeLab.title} · {activeVariant === 'broken' ? activeLab.brokenLabel : 'Reference'}
              </Pill>
            )}
            {activeVariant === 'custom' && <Pill tone="neutral">Custom Scratchpad</Pill>}
          </div>
          <h1 className="text-2xl sm:text-3xl text-white">
            {activeLab && activeVariant !== 'custom'
              ? activeLab.title
              : 'Interactive Circuit Workspace'}
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-3xl">
            {activeLab && activeVariant !== 'custom'
              ? activeLab.goal
              : 'Build or paste OpenQASM 3 circuits up to 12 qubits and inspect amplitudes, phase wheels, and 3D Bloch spheres at every slice.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#A1A1AA]">
          <Cpu className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
          <span>
            {simResult
              ? `${simResult.numQubits}q · ${simResult.slices.length} slices · ${simResult.durationMs.toFixed(1)} ms`
              : 'Web Worker Ready'}
          </span>
          <Button
            variant="cyan"
            size="sm"
            onClick={() => {
              setBottomTab('tutor');
              document
                .getElementById('lab-bottom-workspace')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            Ask AI Tutor
          </Button>
          {isAuthenticated ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleSaveRun()}
                disabled={savingDb || !simResult || tooLargeQubits !== null}
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Run
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleSaveProject()}
                disabled={savingDb || parseErrors.length > 0 || tooLargeQubits !== null}
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Save Project
              </Button>
            </>
          ) : (
            <Link
              to={`/sign-in?redirectTo=${encodeURIComponent('/lab')}`}
              className="rounded-full border border-white/10 bg-[#18181B] px-3 py-1 font-sans text-xs text-[#00D2FF] hover:border-[#00D2FF]/40"
            >
              Sign in to save runs
            </Link>
          )}
        </div>
      </div>

      {/* Circuit Too Large (>12 qubits) Guard State */}
      {tooLargeQubits !== null && (
        <Card className="p-6 border-amber-400/40 bg-amber-500/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg text-white">
                Circuit too large ({tooLargeQubits} qubits)
              </h2>
              <p className="text-xs text-[#C6C5D5] max-w-2xl">
                QBridge simulates full statevectors in your browser up to {MAX_QUBITS} qubits
                (4,096 complex amplitudes per slice). Reduce the qubit register to {MAX_QUBITS} or
                fewer to resume live simulation.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleSelectLab(LAB_DEFINITIONS[0], 'reference')}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to Bell State
          </Button>
        </Card>
      )}

      {/* Main 3-Pane Lab Layout */}
      <div className="flex flex-col lg:flex-row items-stretch gap-4">
        <LabLibrarySidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          activeLabId={activeLabId}
          activeVariant={activeVariant}
          onSelectLab={handleSelectLab}
          onLoadBlank={handleLoadBlank}
          onLoadTooLargeTest={handleLoadTooLargeTest}
        />

        <div className="flex-1 min-w-0 grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-7 min-w-0">
            <CircuitCanvas
              circuit={circuit}
              activeSliceIndex={activeSliceIndex}
              totalSlices={simResult?.slices.length ?? 1}
              isPlaying={isPlaying}
              onSelectSlice={(idx) => {
                setIsPlaying(false);
                setActiveSliceIndex(idx);
              }}
              onPlayToggle={() => setIsPlaying((prev) => !prev)}
              onReset={() => {
                setIsPlaying(false);
                setActiveSliceIndex(0);
              }}
              onPlaceGate={handlePlaceGate}
              onRemoveOp={handleRemoveOp}
              onClearCircuit={handleClearCircuit}
              predictMode={predictMode}
              onTogglePredictMode={() => {
                setPredictMode((prev) => !prev);
                setRevealedMaxSlice(0);
              }}
              revealedMaxSlice={revealedMaxSlice}
              onRevealSlice={(idx) =>
                setRevealedMaxSlice((prev) => Math.max(prev, idx))
              }
              currentSnapshot={currentSnapshot}
            />
          </div>

          <div className="xl:col-span-5 min-w-0">
            <StateInspector
              snapshot={currentSnapshot}
              numQubits={circuit.numQubits}
              isLoading={isSimulating && !simResult}
              isHiddenByPredict={isHiddenByPredict}
            />
          </div>
        </div>
      </div>

      {/* Bottom Workspace: OpenQASM 3, Qiskit, Tutor & Diagnosis, Trace Log */}
      <BottomWorkspace
        labTitle={activeLab?.title}
        labGoal={activeLab?.goal}
        qasmSource={qasmSource}
        onQasmChange={handleQasmChange}
        qiskitCode={qiskitCode}
        parseErrors={parseErrors}
        finding={finding}
        diagnosisContext={activeLab?.diagnosisContext}
        slices={simResult?.slices ?? []}
        numQubits={circuit.numQubits}
        activeSliceIndex={activeSliceIndex}
        onSelectSlice={(idx) => {
          setIsPlaying(false);
          setActiveSliceIndex(idx);
        }}
        activeTab={bottomTab}
        onTabChange={setBottomTab}
      />
    </div>
  );
}
