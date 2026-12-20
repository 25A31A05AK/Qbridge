import {
  ArrowRight,
  Atom,
  BookOpen,
  Bug,
  Code2,
  Compass,
  Cpu,
  Eye,
  Layers,
  Lightbulb,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';
import { Button, Card, Pill } from '../components/ui/Primitives';

const BUG_CLASSES_GUIDE = [
  {
    code: 'wrong_or_missing_phase',
    title: 'Missing or Wrong Relative Phase',
    plainEnglish:
      'Your probabilities look right (e.g. 50% |00⟩ and 50% |11⟩), so a normal histogram hides the bug. QBridge checks phase angles and spots flipped signs before interference breaks.',
    exampleLab: '/lab?lab=bell-state&variant=broken',
  },
  {
    code: 'endianness_mismatch',
    title: 'Qubit-Order / Endianness Mismatch',
    plainEnglish:
      'Qiskit and OpenQASM place q[0] on the far right (little-endian). Reversing wire order or forgetting a final SWAP leaves the right state on mirrored bitstrings.',
    exampleLab: '/lab?lab=qft-3q&variant=broken',
  },
  {
    code: 'ancilla_not_uncomputed',
    title: 'Ancilla Left Entangled',
    plainEnglish:
      'If a helper qubit is not prepared in |−⟩ or not uncomputed, it stays entangled with your query wires—causing its Bloch sphere to shrink inward and killing interference.',
    exampleLab: '/lab?lab=deutsch-jozsa&variant=broken',
  },
  {
    code: 'wrong_rotation_angle',
    title: 'Wrong Rotation Angle',
    plainEnglish:
      'Over- or under-rotating an RX, RY, RZ, or P gate puts amplitudes on the right basis states with skewed weights. QBridge compares Bloch polar and azimuthal angles slice by slice.',
    exampleLab: '/lab?lab=teleportation&variant=broken',
  },
  {
    code: 'missing_diffusion_step',
    title: 'Missing Diffusion Step',
    plainEnglish:
      'In Grover’s search, marking the target with a negative phase leaves every outcome at equal probability until inversion-about-the-mean amplifies the winner.',
    exampleLab: '/lab?lab=grover-2q&variant=broken',
  },
];

const ARCHITECTURE_PILLARS = [
  {
    icon: Cpu,
    title: 'Web Worker Quantum Engine',
    detail:
      'Simulates up to 12 qubits (4,096 complex amplitudes per slice) off the main UI thread using typed Float64Array math and partial-trace Bloch vectors.',
  },
  {
    icon: Code2,
    title: 'Single OpenQASM 3 Source of Truth',
    detail:
      'Canvas drag/keyboard edits and the Monaco OpenQASM 3 editor stay two-way synced while generating clean, read-only Qiskit Python code.',
  },
  {
    icon: Lightbulb,
    title: 'Constrained Socratic AI Tutor',
    detail:
      'Uses deterministic trajectory findings to answer your questions and step through a 3-level hint ladder—never spoiling the corrected gate list.',
  },
  {
    icon: ShieldCheck,
    title: 'Supabase Auth & Row-Level Security',
    detail:
      'Courses and the simulator run freely anytime; verified accounts persist enrollments, saved circuits, and simulation runs behind strict Postgres RLS.',
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 space-y-16">
      {/* Hero */}
      <section className="qb-card p-7 sm:p-10 lg:p-12 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="cyan" live>
            About QBridge
          </Pill>
          <Pill tone="indigo">Intuition ↔ Real Quantum Code</Pill>
        </div>

        <h1 className="text-3xl sm:text-5xl text-white max-w-3xl leading-[1.08]">
          Understand <span className="text-[#00D2FF]">why</span> a quantum circuit fails—not just
          that the final histogram looks wrong.
        </h1>

        <p className="text-sm sm:text-base text-[#C6C5D5] max-w-3xl leading-relaxed">
          Most beginners hit a wall when moving from textbook Bloch spheres to Qiskit code:
          standard simulators only show final measurement counts, hiding relative phase flips,
          qubit bit-order mistakes, and leftover ancilla entanglement. QBridge opens the black box
          at every single gate slice.
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link to="/lab">
            <Button variant="primary" size="lg">
              Launch Quantum Lab <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link to="/courses">
            <Button variant="secondary" size="lg">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Explore Courses
            </Button>
          </Link>
          <Link to="/challenges">
            <Button variant="cyan" size="lg">
              <Bug className="h-4 w-4" aria-hidden="true" />
              Try Broken Challenges
            </Button>
          </Link>
        </div>
      </section>

      {/* Why QBridge vs Traditional Simulators */}
      <section className="space-y-6">
        <div className="space-y-2">
          <Pill tone="neutral">The Problem We Solve</Pill>
          <h2 className="text-3xl text-white">Traditional Simulators vs. QBridge</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card alt className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA]">
                Traditional Shot Simulators
              </span>
              <Pill tone="neutral">Black Box</Pill>
            </div>
            <h3 className="text-xl text-white">Only Final Probabilities</h3>
            <ul className="space-y-2.5 text-sm text-[#A1A1AA] list-disc pl-5">
              <li>Shows only the final bar chart after measurement collapses phase.</li>
              <li>|Φ+⟩ and |Φ−⟩ look identical (50% / 50%), hiding sign errors completely.</li>
              <li>Gives zero explanation of which gate or wire broke an algorithm.</li>
              <li>Code generators either spoil the whole answer or give generic syntax errors.</li>
            </ul>
          </Card>

          <Card className="p-6 space-y-4 border-[#00D2FF]/35">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#00D2FF]">
                QBridge Debugging Workflow
              </span>
              <Pill tone="cyan" live>
                Transparent
              </Pill>
            </div>
            <h3 className="text-xl text-white">Slice-by-Slice State &amp; Socratic Hints</h3>
            <ul className="space-y-2.5 text-sm text-[#C6C5D5] list-disc pl-5">
              <li>
                <strong className="text-white">Predict first:</strong> Commit to expected
                probabilities before revealing a slice.
              </li>
              <li>
                <strong className="text-white">Inspect phase &amp; purity:</strong> View phase
                wheels, angle badges, and 3D Bloch spheres that shrink when entangled.
              </li>
              <li>
                <strong className="text-white">Pinpoint divergence:</strong> See the exact slice
                number and qubit where your state diverges from the target trajectory.
              </li>
              <li>
                <strong className="text-white">Learn with AI Tutor:</strong> Ask questions and
                unlock 3-level hints without ever spoiling the answer code.
              </li>
            </ul>
          </Card>
        </div>
      </section>

      {/* 5 Bug Classes */}
      <section className="space-y-6">
        <div className="space-y-2">
          <Pill tone="cyan">Deterministic Diagnosis Engine</Pill>
          <h2 className="text-3xl text-white">5 Real Quantum Bugs QBridge Catches Automatically</h2>
          <p className="text-sm text-[#A1A1AA] max-w-2xl">
            Every authored lab includes a realistic Broken variant so you can practice spotting each
            bug class in seconds.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BUG_CLASSES_GUIDE.map((bug) => (
            <Card key={bug.code} interactive className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <Pill tone="warning" className="text-[11px] font-mono">
                  {bug.code}
                </Pill>
                <h3 className="text-lg text-white">{bug.title}</h3>
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                  {bug.plainEnglish}
                </p>
              </div>
              <Link
                to={bug.exampleLab}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00D2FF] hover:underline pt-1"
              >
                Debug this bug in Lab <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      </section>

      {/* Architecture */}
      <section className="space-y-6">
        <div className="space-y-2">
          <Pill tone="indigo">How QBridge Works</Pill>
          <h2 className="text-3xl text-white">Built for Speed, Clarity &amp; Accessibility</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ARCHITECTURE_PILLARS.map((pillar) => (
            <Card key={pillar.title} alt className="p-5 flex items-start gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#00D2FF]/35 bg-[#00D2FF]/10 text-[#00D2FF]">
                <pillar.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-lg text-white">{pillar.title}</h3>
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                  {pillar.detail}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Quick Start Steps */}
      <section className="qb-card p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-mono text-[#00D2FF]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>3-STEP QUICK START</span>
          </div>
          <h2 className="text-2xl text-white">Ready to Debug Your First Circuit?</h2>
          <p className="text-xs sm:text-sm text-[#C6C5D5] leading-relaxed">
            <Eye className="inline h-3.5 w-3.5 text-[#00D2FF] mr-1" aria-hidden="true" />
            <strong>1.</strong> Open the Lab and click a <strong>Broken</strong> variant (e.g. Bell
            State or Grover).{' '}
            <Layers className="inline h-3.5 w-3.5 text-[#818CF8] mx-1" aria-hidden="true" />
            <strong>2.</strong> Step through slices and inspect Phase Wheels &amp; Bloch Spheres.{' '}
            <Compass className="inline h-3.5 w-3.5 text-emerald-400 mx-1" aria-hidden="true" />
            <strong>3.</strong> Open <strong>Tutor &amp; Diagnosis</strong> to ask the AI Tutor or
            unlock Socratic hints.
          </p>
        </div>

        <Link to="/lab?lab=bell-state&variant=broken" className="shrink-0">
          <Button variant="primary" size="lg">
            <Atom className="h-4 w-4" aria-hidden="true" />
            Debug Broken Bell State
          </Button>
        </Link>
      </section>
    </div>
  );
}
