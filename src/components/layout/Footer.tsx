import { Link } from 'react-router';
import { Atom } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#09090B] mt-20">
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2 text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/10 text-[#00D2FF]">
                <Atom className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="font-display text-lg">QBridge</span>
            </Link>
            <p className="text-sm text-[#A1A1AA] max-w-md leading-relaxed">
              Interactive quantum algorithm learning platform. Inspect quantum statevectors gate by
              gate, surface trajectory divergence, and reason through circuit bugs with Socratic
              hints.
            </p>
            <p className="text-xs text-[#A1A1AA]">
              OpenQASM 3 subset Web Worker simulator · Deterministic diagnosis · Supabase Auth &amp; RLS.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold font-sans uppercase tracking-wider text-[#C6C5D5] mb-3">
              Platform
            </h2>
            <ul className="space-y-2 text-sm text-[#A1A1AA]">
              <li>
                <Link to="/courses" className="hover:text-white">
                  Courses
                </Link>
              </li>
              <li>
                <Link to="/lab" className="hover:text-white">
                  Quantum Lab
                </Link>
              </li>
              <li>
                <Link to="/challenges" className="hover:text-white">
                  Break-the-Algorithm
                </Link>
              </li>
              <li>
                <Link to="/progress" className="hover:text-white">
                  Progress
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold font-sans uppercase tracking-wider text-[#C6C5D5] mb-3">
              Account & Info
            </h2>
            <ul className="space-y-2 text-sm text-[#A1A1AA]">
              <li>
                <Link to="/about" className="hover:text-white">
                  About QBridge
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-white">
                  Pricing
                </Link>
              </li>
              <li>
                <Link to="/profile" className="hover:text-white">
                  Profile
                </Link>
              </li>
              <li>
                <Link to="/settings" className="hover:text-white">
                  Settings
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#A1A1AA]">
          <span>© {new Date().getFullYear()} QBridge Prototype. OpenQASM 3 subset & Qiskit-style IR.</span>
          <span>Keyboard accessible · Prefers-reduced-motion aware</span>
        </div>
      </div>
    </footer>
  );
}
