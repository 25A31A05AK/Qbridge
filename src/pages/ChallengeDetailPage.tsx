import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  History,
  Lightbulb,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { StateInspector } from '../components/lab/StateInspector';
import { Button, Card, EmptyState, Pill } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import { loadAllChallenges, type ChallengeAttempt } from '../data/challenges';
import { getCompiledReferenceLab } from '../data/labs';
import { diagnoseCircuit } from '../diagnosis/classifier';
import { getHintUpToLevel } from '../diagnosis/tutor';
import { type HintLevel } from '../diagnosis/types';
import { simulateSync } from '../engine/statevector';
import { parseQasm } from '../ir/qasmParser';
import { generateSecureId } from '../lib/secureRandom';
import { grantAchievement, insertSimulationRun } from '../services/supabaseDataService';

export function ChallengeDetailPage() {
  const { challengeId } = useParams();
  const challenge = useMemo(
    () => loadAllChallenges().find((c) => c.id === challengeId),
    [challengeId],
  );
  const compiled = useMemo(
    () => (challenge ? getCompiledReferenceLab(challenge.baseLabId) : null),
    [challenge],
  );

  const [qasm, setQasm] = useState(() => challenge?.brokenQasm ?? '');
  const [hintLevel, setHintLevel] = useState<HintLevel | 0>(0);
  const [attempts, setAttempts] = useState<ChallengeAttempt[]>(
    () => challenge?.sampleAttempts ?? [],
  );
  const { pushToast } = useToast();
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    setQasm(challenge?.brokenQasm ?? '');
    setHintLevel(0);
    setAttempts(challenge?.sampleAttempts ?? []);
  }, [challenge]);

  if (!challenge || !compiled) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title="Challenge not found"
          description="Select an active Break-the-Algorithm challenge from the catalog."
          action={
            <Link to="/challenges">
              <Button variant="primary">Back to Challenges</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const parsed = parseQasm(qasm);
  const sim = parsed.ok ? simulateSync(parsed.circuit) : null;
  const finding =
    parsed.ok && sim
      ? diagnoseCircuit(
          parsed.circuit,
          sim,
          compiled.referenceCircuit,
          compiled.referenceSim,
          compiled.lab.diagnosisContext,
        )
      : null;

  const currentHintLevel: HintLevel | null = hintLevel === 0 ? null : hintLevel;
  const hints =
    finding && currentHintLevel !== null
      ? getHintUpToLevel(finding, currentHintLevel, compiled.lab.diagnosisContext)
      : [];

  const finalSlice = sim && sim.slices.length > 0 ? sim.slices[sim.slices.length - 1] : null;

  const handleVerifyFix = async () => {
    if (!parsed.ok || !finding) {
      pushToast({
        title: 'Fix OpenQASM syntax errors first',
        tone: 'error',
      });
      return;
    }

    const newAttempt: ChallengeAttempt = {
      id: generateSecureId('att', 16),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      fidelityPct: Number((finding.finalFidelity * 100).toFixed(1)),
      bugClass: finding.bugClass,
      summary: finding.summary,
    };

    setAttempts((prev) => [newAttempt, ...prev]);

    if (isAuthenticated && user) {
      try {
        await insertSimulationRun(user.id, {
          scenario_id: challenge.id,
          configuration: { qasm, baseLabId: challenge.baseLabId },
          result: {
            bugClass: finding.bugClass,
            fidelity: finding.finalFidelity,
            summary: finding.summary,
          },
          status: finding.bugClass === 'match' ? 'completed' : 'diagnosed',
        });
        if (finding.bugClass === 'match') {
          await grantAchievement(user.id, `challenge-${challenge.id}`);
        }
      } catch {
        // Non-blocking toast below still reports verification
      }
    }

    pushToast({
      title:
        finding.bugClass === 'match'
          ? 'Challenge solved!'
          : `Diagnosis: ${finding.bugClass.replace(/_/g, ' ')}`,
      description: `Fidelity ${(finding.finalFidelity * 100).toFixed(1)}%`,
      tone: finding.bugClass === 'match' ? 'success' : 'info',
    });
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/challenges"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C6C5D5] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Challenges
        </Link>

        <Link to={`/lab?lab=${challenge.baseLabId}&variant=broken`}>
          <Button variant="secondary" size="sm">
            Open in Full Lab <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      <Card className="p-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="cyan" live>
            {challenge.algorithm}
          </Pill>
          <Pill tone="indigo">{challenge.difficulty}</Pill>
          <Pill tone="warning">Target Bug: {challenge.targetBugClass.replace(/_/g, ' ')}</Pill>
        </div>
        <h1 className="text-3xl text-white">{challenge.title}</h1>
        <p className="text-sm text-[#C6C5D5] max-w-3xl">{challenge.goal}</p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editor + Verification */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl text-white">Broken OpenQASM 3 Circuit</h2>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setQasm(challenge.brokenQasm)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Broken
                </Button>
                <Button variant="primary" size="sm" onClick={() => void handleVerifyFix()}>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Verify Fix
                </Button>
              </div>
            </div>

            <textarea
              value={qasm}
              onChange={(e) => setQasm(e.target.value)}
              aria-label="Challenge OpenQASM 3 editor"
              rows={11}
              spellCheck={false}
              className="w-full rounded-xl border border-white/10 bg-[#09090B] p-3 font-mono text-xs text-white"
            />

            {!parsed.ok && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs font-mono text-rose-200"
              >
                Line {parsed.errors[0].line}: {parsed.errors[0].message}
              </div>
            )}

            {finding && (
              <div className="rounded-xl border border-white/10 bg-[#09090B] p-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {finding.bugClass === 'match' && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  )}
                  <span className="text-sm font-medium text-white">{finding.title}</span>
                </div>
                <Pill tone={finding.bugClass === 'match' ? 'success' : 'warning'}>
                  Fidelity {(finding.finalFidelity * 100).toFixed(1)}%
                </Pill>
              </div>
            )}
          </Card>

          {/* Hint Ladder */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl text-white">Hint Ladder</h2>
              <Button
                variant="secondary"
                size="sm"
                disabled={hintLevel >= 3}
                onClick={() =>
                  setHintLevel((prev) => Math.min(3, prev + 1) as HintLevel)
                }
              >
                <Lightbulb className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
                {hintLevel === 0 ? 'Ask for a hint' : `Reveal Hint ${hintLevel}/3`}
              </Button>
            </div>
            {hints.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">
                Request progressive Socratic hints without exposing the corrected gates.
              </p>
            ) : (
              <div className="space-y-2">
                {hints.map((h) => (
                  <div
                    key={h.level}
                    className="rounded-xl border border-white/10 bg-[#09090B] p-3 text-xs space-y-1"
                  >
                    <div className="font-semibold text-[#00D2FF]">
                      Level {h.level}: {h.label}
                    </div>
                    <p className="text-[#C6C5D5]">{h.content}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Attempt History */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
              <h2 className="text-xl text-white">Attempt History</h2>
            </div>
            <div className="space-y-2">
              {attempts.map((att) => (
                <div
                  key={att.id}
                  className="rounded-xl border border-white/10 bg-[#09090B] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono text-white">
                      {att.timestamp}{' '}
                      {att.isSample && (
                        <span className="text-[#A1A1AA]">(Sample data)</span>
                      )}
                    </div>
                    <p className="text-[#A1A1AA]">{att.summary}</p>
                  </div>
                  <Pill tone={att.bugClass === 'match' ? 'success' : 'warning'}>
                    {att.fidelityPct}% · {att.bugClass.replace(/_/g, ' ')}
                  </Pill>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Live State Inspector */}
        <div className="lg:col-span-5">
          <StateInspector
            snapshot={finalSlice}
            numQubits={sim?.numQubits ?? compiled.referenceSim.numQubits}
            isLoading={false}
            isHiddenByPredict={false}
          />
        </div>
      </div>
    </div>
  );
}
