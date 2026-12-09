import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { AgentRole } from '../../types/event';

type ButtonVariant = 'primary' | 'secondary' | 'neutral' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)] border border-transparent shadow-[var(--shadow-control)]',
  secondary:
    'text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-default)] shadow-[var(--shadow-control)]',
  neutral:
    'text-white bg-[var(--text-primary)] hover:bg-[#2B2E2C] border border-transparent shadow-[var(--shadow-control)]',
  ghost:
    'text-[var(--text-secondary)] bg-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent',
  danger:
    'text-[var(--text-muted)] bg-transparent hover:text-[var(--status-error)] hover:bg-[var(--status-error-bg)] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2 text-sm rounded-lg',
  lg: 'px-5 py-2.5 text-sm rounded-lg',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="panel-card rounded-xl py-16 px-6 text-center space-y-4">
      <div className="w-10 h-10 rounded-full border border-[var(--border-default)] bg-[var(--bg-muted)] mx-auto flex items-center justify-center">
        <span className="w-2 h-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl text-[var(--text-primary)]">{title}</h2>
        <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      </div>
      {action && <div className="pt-2 flex flex-wrap items-center justify-center gap-3">{action}</div>}
    </div>
  );
}

type BadgeTone = 'neutral' | 'mastermind' | 'workhorse' | 'advocate' | 'success' | 'warning' | 'error' | 'accent';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--bg-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  mastermind: 'bg-[var(--agent-mastermind-bg)] text-[var(--agent-mastermind)] border-[var(--agent-mastermind-border)]',
  workhorse: 'bg-[var(--agent-workhorse-bg)] text-[#9B6B1E] border-[var(--agent-workhorse-border)]',
  advocate: 'bg-[var(--agent-advocate-bg)] text-[var(--agent-advocate)] border-[var(--agent-advocate-border)]',
  success: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
  warning: 'bg-[var(--status-warning-bg)] text-[#9B6B1E] border-[var(--status-warning-border)]',
  error: 'bg-[var(--status-error-bg)] text-[var(--status-error)] border-[var(--status-error-border)]',
  accent: 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent-border)]',
};

export function StatusBadge({
  tone = 'neutral',
  children,
  className = '',
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium leading-4 whitespace-nowrap ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Custom geometric identity marks for Mastermind, Workhorse, and Devil's Advocate.
 */
export function AgentEmblem({
  role,
  size = 20,
  className = '',
}: {
  role: AgentRole;
  size?: number;
  className?: string;
}) {
  if (role === 'mastermind') {
    // Architectural compass / strategic diamond triad
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <polygon
          points="12,2.5 21,12 12,21.5 3,12"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <polygon
          points="12,6.75 17.25,12 12,17.25 6.75,12"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="2 2"
        />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
    );
  }

  if (role === 'workhorse') {
    // Precision interlocking schedule & budget matrix
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <rect x="3.5" y="4" width="17" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
        <line x1="3.5" y1="9.5" x2="20.5" y2="9.5" stroke="currentColor" strokeWidth="1.5" />
        <line x1="9.5" y1="9.5" x2="9.5" y2="20" stroke="currentColor" strokeWidth="1.5" />
        <rect x="12.5" y="12.5" width="5" height="2" rx="1" fill="currentColor" />
        <rect x="12.5" y="16" width="3.5" height="1.75" rx="0.875" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }

  // Devil's Advocate: calibrated inspection prism / cross-audit lens
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7.25V13.25" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="16.5" r="1.15" fill="currentColor" />
      <path d="M5.5 5.5L8 8M18.5 5.5L16 8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
}
