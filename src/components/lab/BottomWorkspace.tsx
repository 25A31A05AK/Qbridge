import { Suspense, lazy, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  ListTree,
} from 'lucide-react';
import {
  type DiagnosisFinding,
  type LabDiagnosisContext,
} from '../../diagnosis/types';
import { extractAmplitudes } from '../../engine/statevector';
import { type SliceSnapshot } from '../../engine/types';
import { type QasmDiagnostic } from '../../ir/types';
import { cn } from '../../lib/cn';
import { Button, Pill, Skeleton } from '../ui/Primitives';
import { useToast } from '../ui/toastContext';
import { SocraticTutorPanel } from './SocraticTutorPanel';

export type BottomTab = 'qasm' | 'qiskit' | 'tutor' | 'trace';
const LazyMonacoEditor = lazy(() => import('@monaco-editor/react'));

interface BottomWorkspaceProps {
  labTitle?: string;
  labGoal?: string;
  qasmSource: string;
  onQasmChange: (value: string) => void;
  qiskitCode: string;
  parseErrors: QasmDiagnostic[];
  finding: DiagnosisFinding | null;
  diagnosisContext?: LabDiagnosisContext;
  slices: SliceSnapshot[];
  numQubits: number;
  activeSliceIndex: number;
  onSelectSlice: (index: number) => void;
  activeTab?: BottomTab;
  onTabChange?: (tab: BottomTab) => void;
}

export function BottomWorkspace({
  labTitle,
  labGoal,
  qasmSource,
  onQasmChange,
  qiskitCode,
  parseErrors,
  finding,
  diagnosisContext,
  slices,
  numQubits,
  activeSliceIndex,
  onSelectSlice,
  activeTab: controlledTab,
  onTabChange,
}: BottomWorkspaceProps) {
  const [internalTab, setInternalTab] = useState<BottomTab>('qasm');
  const tab = controlledTab ?? internalTab;
  const setTab = (next: BottomTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  const [copiedQiskit, setCopiedQiskit] = useState(false);
  const [usePlainEditor, setUsePlainEditor] = useState(false);
  const { pushToast } = useToast();

  const activeSlice =
    slices.length > 0 ? slices[Math.min(activeSliceIndex, slices.length - 1)] : null;

  const handleCopyQiskit = async () => {
    try {
      await navigator.clipboard.writeText(qiskitCode);
      setCopiedQiskit(true);
      pushToast({ title: 'Qiskit code copied', tone: 'success' });
      window.setTimeout(() => setCopiedQiskit(false), 1800);
    } catch {
      pushToast({ title: 'Clipboard unavailable in this browser context', tone: 'error' });
    }
  };

  const tabs: Array<{ id: BottomTab; label: string; badge?: string }> = [
    {
      id: 'qasm',
      label: 'OpenQASM 3',
      badge: parseErrors.length > 0 ? `${parseErrors.length} err` : undefined,
    },
    { id: 'qiskit', label: 'Qiskit Code (Read-only)' },
    {
      id: 'tutor',
      label: 'AI Tutor & Diagnosis',
      badge: finding?.severity === 'error' ? 'Issue' : finding ? 'OK' : undefined,
    },
    { id: 'trace', label: `Trace Log (${slices.length})` },
  ];

  return (
    <section
      id="lab-bottom-workspace"
      aria-label="Code and diagnosis workspace"
      className="qb-card p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div role="tablist" aria-label="Bottom workspace tabs" className="flex flex-wrap gap-1.5">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                tab === item.id
                  ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF]'
                  : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
              )}
            >
              <span>{item.label}</span>
              {item.badge && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-mono',
                    item.badge === 'OK'
                      ? 'bg-emerald-400/15 text-emerald-300'
                      : 'bg-amber-400/15 text-amber-300',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'qasm' && (
          <button
            type="button"
            onClick={() => setUsePlainEditor((prev) => !prev)}
            className="text-xs text-[#A1A1AA] hover:text-white underline"
          >
            {usePlainEditor ? 'Use Monaco Editor' : 'Plain Text Mode'}
          </button>
        )}
      </div>

      <div role="tabpanel">
        {tab === 'qasm' && (
          <div className="space-y-3">
            {parseErrors.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 space-y-1.5"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>OpenQASM 3 Parse Error (Canvas preserved at last valid state)</span>
                </div>
                <ul className="space-y-1 text-xs font-mono text-rose-200/90 pl-6 list-disc">
                  {parseErrors.map((err, idx) => (
                    <li key={`${err.line}-${err.column}-${idx}`}>
                      Line {err.line}:{err.column} [{err.code}] — {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl border border-white/10 bg-[#09090B] overflow-hidden">
              {usePlainEditor ? (
                <textarea
                  value={qasmSource}
                  onChange={(e) => onQasmChange(e.target.value)}
                  aria-label="OpenQASM 3 editor"
                  spellCheck={false}
                  className="w-full h-64 bg-[#09090B] p-3 font-mono text-xs text-white focus:outline-none resize-y"
                />
              ) : (
                <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                  <LazyMonacoEditor
                    height="256px"
                    defaultLanguage="cpp"
                    theme="vs-dark"
                    value={qasmSource}
                    onChange={(value) => onQasmChange(value ?? '')}
                    loading={<Skeleton className="h-64 w-full" />}
                    options={{
                      minimap: { enabled: false },
                      fontSize: 13,
                      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                      lineNumbers: 'on',
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      padding: { top: 10, bottom: 10 },
                      tabSize: 2,
                    }}
                  />
                </Suspense>
              )}
            </div>
          </div>
        )}

        {tab === 'qiskit' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
                Auto-generated from Circuit IR (read-only)
              </span>
              <Button variant="secondary" size="sm" onClick={handleCopyQiskit}>
                {copiedQiskit ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Python
                  </>
                )}
              </Button>
            </div>
            <pre className="rounded-xl border border-white/10 bg-[#09090B] p-4 font-mono text-xs text-[#C6C5D5] overflow-x-auto max-h-64">
              <code>{qiskitCode}</code>
            </pre>
          </div>
        )}

        <div className={tab === 'tutor' ? 'block' : 'hidden'} aria-hidden={tab !== 'tutor'}>
          <SocraticTutorPanel
            labTitle={labTitle}
            labGoal={labGoal}
            finding={finding}
            diagnosisContext={diagnosisContext}
            activeSlice={activeSlice}
            slicesCount={slices.length}
            numQubits={numQubits}
            onSelectSlice={onSelectSlice}
          />
        </div>

        {tab === 'trace' && (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {slices.length === 0 ? (
              <div className="text-xs text-[#A1A1AA] p-4">No slices simulated yet.</div>
            ) : (
              slices.map((s) => {
                const topAmps =
                  numQubits > 0 && numQubits <= 6
                    ? extractAmplitudes(s.statevector, numQubits)
                        .filter((a) => a.probability > 0.01)
                        .slice(0, 4)
                        .map((a) => `${a.ket} (${(a.probability * 100).toFixed(0)}%)`)
                        .join(', ')
                    : `${s.bloch.length} qubit(s) evolved`;
                const entangledCount = s.bloch.filter((b) => b.isEntangled).length;
                return (
                  <button
                    key={s.sliceIndex}
                    type="button"
                    onClick={() => onSelectSlice(s.sliceIndex)}
                    className={cn(
                      'w-full text-left rounded-xl border p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors',
                      activeSliceIndex === s.sliceIndex
                        ? 'border-[#00D2FF]/50 bg-[#00D2FF]/10'
                        : 'border-white/10 bg-[#09090B] hover:border-white/25',
                    )}
                  >
                    <div className="flex items-center gap-2 font-mono">
                      <ListTree className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
                      <span className="text-white font-semibold">Slice {s.sliceIndex}</span>
                      <span className="text-[#C6C5D5]">{s.label}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-[#A1A1AA]">
                      <span>{topAmps}</span>
                      {entangledCount > 0 && (
                        <Pill tone="warning" className="px-2 py-0 text-[10px]">
                          {entangledCount} entangled
                        </Pill>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </section>
  );
}
