import React, { useCallback, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { generateSecureId } from '../../lib/secureRandom';
import { ToastContext, type ToastItem } from './toastContext';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'cyan';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#818CF8] text-black font-semibold hover:bg-[#6366F1] hover:text-white border border-transparent',
    secondary:
      'bg-[#1E1F26] text-white font-medium hover:bg-[#272833] border border-white/15',
    ghost:
      'bg-transparent text-[#C6C5D5] font-medium hover:text-white hover:bg-white/5 border border-transparent',
    cyan:
      'bg-[#00D2FF]/15 text-[#00D2FF] font-semibold hover:bg-[#00D2FF]/25 border border-[#00D2FF]/40 qb-live-glow',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs rounded-full',
    md: 'px-4 py-2 text-sm rounded-full',
    lg: 'px-6 py-3 text-sm rounded-full',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:pointer-events-none cursor-pointer',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  alt?: boolean;
}

export function Card({
  interactive = false,
  alt = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        alt ? 'qb-card-alt' : 'qb-card',
        interactive && 'transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/20',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface PillProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'cyan' | 'indigo' | 'warning' | 'success';
  live?: boolean;
}

export function Pill({
  tone = 'neutral',
  live = false,
  className,
  children,
  ...props
}: PillProps) {
  const tones: Record<NonNullable<PillProps['tone']>, string> = {
    neutral: 'bg-white/5 text-[#C6C5D5] border-white/10',
    cyan: 'bg-[#00D2FF]/10 text-[#00D2FF] border-[#00D2FF]/35',
    indigo: 'bg-[#818CF8]/15 text-[#A5B4FC] border-[#818CF8]/35',
    warning: 'bg-amber-400/10 text-amber-300 border-amber-400/35',
    success: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/35',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-wide',
        tones[tone],
        live && 'qb-live-glow',
        className,
      )}
      {...props}
    >
      {live && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#00D2FF] animate-pulse"
        />
      )}
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-xl bg-white/5 border border-white/5', className)}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-8 text-center flex flex-col items-center justify-center gap-3">
      {icon && (
        <div className="h-11 w-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[#00D2FF]">
          {icon}
        </div>
      )}
      <h3 className="text-xl text-white">{title}</h3>
      <p className="text-sm text-[#A1A1AA] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = generateSecureId('toast', 16);
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        role="region"
        aria-live="polite"
        aria-label="Notifications"
        className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto qb-card p-3.5 flex items-start gap-3 border-white/15 bg-[#18181B]"
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Info className="h-4 w-4 text-[#00D2FF] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#A1A1AA] mt-0.5">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#A1A1AA] hover:text-white p-0.5 rounded"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
