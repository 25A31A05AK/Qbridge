import { Check } from 'lucide-react';
import { Link } from 'react-router';
import { Button, Card, Pill } from '../components/ui/Primitives';

const TIERS = [
  {
    name: 'Learner',
    price: '$0',
    period: 'Prototype Preview',
    description: 'Browser-local Web Worker quantum simulator up to 12 qubits and core courses.',
    features: [
      'Up to 12-qubit statevector simulation',
      'OpenQASM 3 subset & Qiskit export',
      'Deterministic trajectory bug diagnosis',
      '3-level Socratic hint ladder',
    ],
    cta: 'Launch Lab',
    to: '/lab',
    featured: false,
  },
  {
    name: 'Classroom',
    price: 'Placeholder',
    period: 'UI Only · No Checkout',
    description: 'Planned cohort tooling for quantum computing instructors and teaching assistants.',
    features: [
      'Custom Break-the-Algorithm challenge sets',
      'Cohort diagnosis analytics',
      'Server-side LLM tutor gateway',
      'Sandboxed Qiskit grading integration',
    ],
    cta: 'Explore Challenges',
    to: '/challenges',
    featured: true,
  },
];

export function PricingPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <Pill tone="neutral">Pricing Placeholder · No Checkout</Pill>
        <h1 className="text-3xl sm:text-5xl text-white">Plans for Learners &amp; Classrooms</h1>
        <p className="text-sm sm:text-base text-[#A1A1AA]">
          Static pricing UI placeholder for the QBridge prototype. All core simulator and debugging
          features run locally in your browser.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
        {TIERS.map((tier) => (
          <Card
            key={tier.name}
            className={`p-7 flex flex-col justify-between gap-6 ${
              tier.featured ? 'border-[#00D2FF]/45' : ''
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl text-white">{tier.name}</h2>
                <Pill tone={tier.featured ? 'cyan' : 'neutral'}>{tier.period}</Pill>
              </div>
              <div className="text-3xl font-mono font-semibold text-white">{tier.price}</div>
              <p className="text-sm text-[#A1A1AA]">{tier.description}</p>
              <ul className="space-y-2 border-t border-white/10 pt-4">
                {tier.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-xs text-[#C6C5D5]">
                    <Check className="h-4 w-4 text-[#00D2FF] shrink-0" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link to={tier.to} className="block">
              <Button variant={tier.featured ? 'primary' : 'secondary'} className="w-full">
                {tier.cta}
              </Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
