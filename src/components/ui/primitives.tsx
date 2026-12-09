import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'neutral' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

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
    'text-white bg-[var(--text-primary)] hover:bg-slate-800 border border-transparent shadow-[var(--shadow-control)]',
  ghost:
    'text-[var(--accent)] bg-transparent hover:bg-[var(--accent-subtle)] border border-transparent',
  danger:
    'text-[var(--text-caption)] bg-transparent hover:text-[var(--status-error)] hover:bg-[var(--status-error-bg)] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-md',
  md: 'px-4 py-2 text-sm rounded-lg',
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
      className={`inline-flex items-center justify-center gap-1.5 font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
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
    <div className="panel-card rounded-xl py-14 px-6 text-center space-y-3">
      <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">{title}</h2>
      <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="pt-1 flex items-center justify-center gap-3">{action}</div>}
    </div>
  );
}
