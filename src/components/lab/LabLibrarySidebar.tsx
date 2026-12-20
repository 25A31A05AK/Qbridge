import { AlertTriangle, BookOpen, ChevronLeft, ChevronRight, FilePlus2, Sparkles } from 'lucide-react';
import { LAB_DEFINITIONS, type LabDefinition } from '../../data/labs';
import { cn } from '../../lib/cn';
import { Pill } from '../ui/Primitives';

interface LabLibrarySidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeLabId: string;
  activeVariant: 'reference' | 'broken' | 'custom';
  onSelectLab: (lab: LabDefinition, variant: 'reference' | 'broken') => void;
  onLoadBlank: (numQubits: number) => void;
  onLoadTooLargeTest: () => void;
}

export function LabLibrarySidebar({
  collapsed,
  onToggleCollapse,
  activeLabId,
  activeVariant,
  onSelectLab,
  onLoadBlank,
  onLoadTooLargeTest,
}: LabLibrarySidebarProps) {
  if (collapsed) {
    return (
      <aside
        aria-label="Lab library collapsed"
        className="qb-card p-2 flex lg:flex-col items-center justify-between lg:justify-start gap-3 shrink-0"
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand lab library"
          title="Expand lab library"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white hover:border-white/25"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="text-xs font-medium text-[#A1A1AA] lg:[writing-mode:vertical-rl] lg:rotate-180">
          Lab Library ({LAB_DEFINITIONS.length})
        </span>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Lab library"
      className="qb-card p-4 space-y-4 w-full lg:w-72 shrink-0 flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
          <h2 className="text-lg text-white">Lab Library</h2>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Collapse lab library"
          title="Collapse lab library"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white hover:border-white/25"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3 overflow-y-auto pr-0.5 max-h-[560px]">
        {LAB_DEFINITIONS.map((lab) => {
          const isLabActive = activeLabId === lab.id;
          return (
            <div
              key={lab.id}
              className={cn(
                'rounded-2xl border p-3 space-y-2.5 transition-colors',
                isLabActive
                  ? 'border-[#00D2FF]/40 bg-[#09090B]'
                  : 'border-white/10 bg-[#1E1F26]/70 hover:border-white/20',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-sans font-semibold text-white">{lab.title}</h3>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">{lab.subtitle}</p>
                </div>
                <Pill tone="neutral" className="px-2 py-0.5 text-[11px] shrink-0">
                  {lab.numQubits}q
                </Pill>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectLab(lab, 'reference')}
                  className={cn(
                    'rounded-full px-2.5 py-1.5 text-xs font-medium border text-center transition-colors',
                    isLabActive && activeVariant === 'reference'
                      ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF]'
                      : 'border-white/10 bg-[#18181B] text-[#C6C5D5] hover:text-white',
                  )}
                >
                  <Sparkles className="inline h-3 w-3 mr-1" aria-hidden="true" />
                  Reference
                </button>
                <button
                  type="button"
                  onClick={() => onSelectLab(lab, 'broken')}
                  className={cn(
                    'rounded-full px-2.5 py-1.5 text-xs font-medium border text-center transition-colors',
                    isLabActive && activeVariant === 'broken'
                      ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                      : 'border-white/10 bg-[#18181B] text-[#C6C5D5] hover:text-white',
                  )}
                >
                  <AlertTriangle className="inline h-3 w-3 mr-1" aria-hidden="true" />
                  Broken
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-white/10 pt-3 space-y-2">
        <div className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
          Scratchpad & Edge States
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onLoadBlank(2)}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#09090B] px-3 py-1.5 text-xs text-[#C6C5D5] hover:text-white hover:border-white/25"
          >
            <FilePlus2 className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
            Empty 2q
          </button>
          <button
            type="button"
            onClick={() => onLoadBlank(3)}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#09090B] px-3 py-1.5 text-xs text-[#C6C5D5] hover:text-white hover:border-white/25"
          >
            Empty 3q
          </button>
          <button
            type="button"
            onClick={onLoadTooLargeTest}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#09090B] px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-amber-300 hover:border-amber-400/30"
          >
            Test &gt;12q Limit
          </button>
        </div>
      </div>
    </aside>
  );
}
