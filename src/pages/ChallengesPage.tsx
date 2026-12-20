import React, { useMemo, useState } from 'react';
import { ArrowRight, Bug, Plus, ShieldAlert, X } from 'lucide-react';
import { Link } from 'react-router';
import { Button, Card, EmptyState, Pill } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import {
  loadAllChallenges,
  saveCustomChallenge,
  type ChallengeAlgorithm,
  type ChallengeDefinition,
} from '../data/challenges';
import { LAB_DEFINITIONS } from '../data/labs';
import { cn } from '../lib/cn';
import { generateSecureId } from '../lib/secureRandom';
import { upsertProject } from '../services/supabaseDataService';

type DifficultyFilter = 'All' | 'Beginner' | 'Intermediate' | 'Advanced';

const ALGORITHMS: Array<'All' | ChallengeAlgorithm> = [
  'All',
  'Bell State',
  'Deutsch-Jozsa',
  'Grover',
  'QFT',
  'Teleportation',
];

const BUG_PRESETS = [
  { label: 'Missing / wrong relative phase', bugClass: 'wrong_or_missing_phase' as const },
  { label: 'Qubit-order / endianness mismatch', bugClass: 'endianness_mismatch' as const },
  { label: 'Ancilla left entangled', bugClass: 'ancilla_not_uncomputed' as const },
  { label: 'Wrong rotation angle', bugClass: 'wrong_rotation_angle' as const },
  { label: 'Missing diffusion step', bugClass: 'missing_diffusion_step' as const },
];

export function ChallengesPage() {
  const [challenges, setChallenges] = useState<ChallengeDefinition[]>(() => loadAllChallenges());
  const [algoFilter, setAlgoFilter] = useState<'All' | ChallengeAlgorithm>('All');
  const [diffFilter, setDiffFilter] = useState<DifficultyFilter>('All');
  const [showCreate, setShowCreate] = useState(false);

  // Create Challenge form state
  const [title, setTitle] = useState('');
  const [baseLabId, setBaseLabId] = useState(LAB_DEFINITIONS[0].id);
  const [bugIdx, setBugIdx] = useState(0);
  const [visibility, setVisibility] = useState<ChallengeDefinition['visibility']>('Public');
  const { pushToast } = useToast();
  const { user, isAuthenticated } = useAuth();

  const filtered = useMemo(() => {
    return challenges.filter((c) => {
      if (algoFilter !== 'All' && c.algorithm !== algoFilter) return false;
      if (diffFilter !== 'All' && c.difficulty !== diffFilter) return false;
      return true;
    });
  }, [challenges, algoFilter, diffFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const baseLab = LAB_DEFINITIONS.find((l) => l.id === baseLabId) ?? LAB_DEFINITIONS[0];
    const preset = BUG_PRESETS[bugIdx] ?? BUG_PRESETS[0];
    const algoMap: Record<string, ChallengeAlgorithm> = {
      'bell-state': 'Bell State',
      'deutsch-jozsa': 'Deutsch-Jozsa',
      'grover-2q': 'Grover',
      'qft-3q': 'QFT',
      teleportation: 'Teleportation',
    };

    const created: ChallengeDefinition = {
      id: generateSecureId('custom', 16),
      title: title.trim() || `Debug ${baseLab.title}`,
      algorithm: algoMap[baseLab.id] ?? 'Bell State',
      difficulty: baseLab.difficulty,
      baseLabId: baseLab.id,
      targetBugClass: preset.bugClass,
      visibility,
      goal: `Custom challenge based on ${baseLab.title}: diagnose and fix "${preset.label}".`,
      brokenQasm: baseLab.brokenQasm,
      sampleAttempts: [],
      isCustom: true,
    };

    const updated = saveCustomChallenge(created);
    setChallenges(updated);

    if (isAuthenticated && user) {
      try {
        await upsertProject(user.id, {
          title: created.title,
          slug: created.id,
          description: created.goal,
          stack: {
            kind: 'challenge',
            baseLabId: created.baseLabId,
            targetBugClass: created.targetBugClass,
            qasm: created.brokenQasm,
          },
          visibility:
            created.visibility === 'Public'
              ? 'public'
              : created.visibility === 'Unlisted'
                ? 'unlisted'
                : 'private',
        });
      } catch {
        // Local state still retains challenge if DB write fails
      }
    }

    setTitle('');
    setShowCreate(false);
    pushToast({
      title: 'Challenge created',
      description: isAuthenticated
        ? `${created.title} saved to your account`
        : `${created.title} (${created.visibility})`,
      tone: 'success',
    });
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="cyan" live>
              Break-the-Algorithm
            </Pill>
            <Pill tone="neutral">Sample &amp; Local Challenges</Pill>
          </div>
          <h1 className="text-3xl sm:text-4xl text-white">Quantum Debugging Challenges</h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] max-w-2xl">
            Each challenge hands you a subtly broken OpenQASM 3 circuit. Inspect slice trajectories,
            identify the bug class, and verify your fix.
          </p>
        </div>

        <Button variant="primary" onClick={() => setShowCreate((prev) => !prev)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Challenge
        </Button>
      </div>

      {/* Create Challenge Flow */}
      {showCreate && (
        <Card className="p-6 space-y-5 border-[#00D2FF]/35">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h2 className="text-xl text-white">Create a Break-the-Algorithm Challenge</h2>
              <p className="text-xs text-[#A1A1AA]">
                Choose a base lab, introduce a targeted bug class, and save locally in prototype mode.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              aria-label="Close create challenge form"
              className="rounded-full p-1.5 text-[#A1A1AA] hover:text-white hover:bg-white/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs">
              <span className="text-[#C6C5D5] font-medium">Challenge Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Spot the Inverted Grover Phase"
                required
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-[#A1A1AA]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="text-[#C6C5D5] font-medium">Base Lab</span>
              <select
                value={baseLabId}
                onChange={(e) => setBaseLabId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white"
              >
                {LAB_DEFINITIONS.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.title} ({lab.difficulty})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="text-[#C6C5D5] font-medium">Intentionally Introduced Bug</span>
              <select
                value={bugIdx}
                onChange={(e) => setBugIdx(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white"
              >
                {BUG_PRESETS.map((preset, idx) => (
                  <option key={preset.bugClass} value={idx}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="text-[#C6C5D5] font-medium">Visibility</span>
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as ChallengeDefinition['visibility'])
                }
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white"
              >
                <option value="Public">Public</option>
                <option value="Unlisted">Unlisted</option>
                <option value="Course Cohort">Course Cohort</option>
              </select>
            </label>

            <div className="md:col-span-2 flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Publish Challenge (Local)
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by algorithm">
            {ALGORITHMS.map((algo) => (
              <button
                key={algo}
                type="button"
                onClick={() => setAlgoFilter(algo)}
                aria-pressed={algoFilter === algo}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                  algoFilter === algo
                    ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF]'
                    : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
                )}
              >
                {algo}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by difficulty">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as DifficultyFilter[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDiffFilter(d)}
                aria-pressed={diffFilter === d}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                  diffFilter === d
                    ? 'border-[#818CF8] bg-[#818CF8]/20 text-white'
                    : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
                )}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Challenge Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bug className="h-5 w-5" aria-hidden="true" />}
          title="No matching challenges"
          description="Clear the algorithm or difficulty filters to view all challenges."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setAlgoFilter('All');
                setDiffFilter('All');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((challenge) => (
            <Card key={challenge.id} interactive className="p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Pill tone="indigo">{challenge.algorithm}</Pill>
                  <Pill tone={challenge.difficulty === 'Beginner' ? 'cyan' : 'neutral'}>
                    {challenge.difficulty}
                  </Pill>
                </div>

                <h2 className="text-xl text-white">{challenge.title}</h2>
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                  {challenge.goal}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Pill tone="warning" className="text-[11px]">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    {challenge.targetBugClass.replace(/_/g, ' ')}
                  </Pill>
                  {challenge.isCustom && (
                    <Pill tone="cyan" className="text-[11px]">
                      Custom · {challenge.visibility}
                    </Pill>
                  )}
                </div>
              </div>

              <div className="border-t border-white/10 pt-4 flex items-center justify-between gap-2">
                <span className="text-xs text-[#A1A1AA]">
                  {challenge.sampleAttempts.length} attempt(s)
                </span>
                <Link to={`/challenges/${challenge.id}`}>
                  <Button variant="primary" size="sm">
                    Debug Challenge <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
