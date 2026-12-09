import { Command, LogIn, LogOut, Plus } from 'lucide-react';
import type { AuthUser } from '../../lib/api';
import { Button } from '../ui/primitives';

export type AppRoute = 'overview' | 'auth' | 'create' | 'workflow' | 'studio' | 'plans';

interface TopBarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenCommandPalette: () => void;
  isGenerating?: boolean;
  user: AuthUser | null;
  onLogout: () => void;
}

const NAV_ITEMS: { id: Exclude<AppRoute, 'auth'>; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'create', label: 'Create Event' },
  { id: 'workflow', label: 'Agent Workflow' },
  { id: 'studio', label: 'Command Centre' },
  { id: 'plans', label: 'Saved Plans' },
];

export function TopBar({
  activeRoute,
  onNavigate,
  onOpenCommandPalette,
  isGenerating,
  user,
  onLogout,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-canvas)]/95 backdrop-blur-sm border-b border-[var(--border-subtle)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <a
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('overview');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg px-1.5 -mx-1.5 py-1 group"
        >
          <span
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            aria-hidden="true"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--agent-mastermind)]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--agent-workhorse)]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--agent-advocate)]" />
          </span>
          <span className="font-display text-xl tracking-[-0.01em] text-[var(--text-primary)]">
            Agent Trio
          </span>
          <span className="hidden xl:inline-block text-[10px] font-mono uppercase tracking-[0.12em] text-[var(--text-muted)] border-l border-[var(--border-default)] pl-2.5">
            Backstage OS
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 lg:gap-2 text-xs lg:text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.id;
            const showRunningDot = item.id === 'workflow' && isGenerating;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors duration-150 ${
                  isActive
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold border border-[var(--border-default)] shadow-[var(--shadow-control)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/70 border border-transparent'
                }`}
              >
                {showRunningDot && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse"
                    aria-hidden="true"
                  />
                )}
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette (Ctrl+K)"
            className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-input)] cursor-pointer transition-colors"
          >
            <Command className="w-3.5 h-3.5" aria-hidden="true" />
            <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[var(--text-caption)]">
              ⌘K
            </kbd>
          </button>

          {user ? (
            <>
              <span className="hidden lg:inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] max-w-[140px] truncate">
                {user.name}
              </span>
              <Button variant="ghost" size="sm" onClick={onLogout} title="Sign Out">
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => onNavigate('auth')}>
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In</span>
            </Button>
          )}

          <Button variant="primary" size="sm" onClick={() => onNavigate('create')} className="px-3.5 py-2">
            <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span className="hidden sm:inline">Create Event</span>
          </Button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center overflow-x-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[42px] px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 cursor-pointer transition-colors ${
                isActive
                  ? 'text-[var(--text-primary)] border-[var(--accent)]'
                  : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
