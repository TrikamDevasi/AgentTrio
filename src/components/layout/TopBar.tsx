import { Plus } from 'lucide-react';
import { Button } from '../ui/primitives';

export type AppRoute = 'overview' | 'create' | 'studio' | 'plans';

interface TopBarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const NAV_ITEMS: { id: AppRoute; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'create', label: 'Create Event' },
  { id: 'studio', label: 'Plan Studio' },
  { id: 'plans', label: 'Saved Plans' },
];

export function TopBar({ activeRoute, onNavigate }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <a
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('overview');
          }}
          className="font-display text-lg font-bold tracking-[-0.015em] text-[var(--text-primary)] whitespace-nowrap shrink-0 rounded-md px-1 -mx-1 py-1"
        >
          Agent Trio
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`py-2 whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 ${
                  isActive
                    ? 'text-[var(--text-primary)] font-semibold border-[var(--accent)]'
                    : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-primary)] hover:border-[var(--border-default)]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <Button variant="secondary" size="md" onClick={() => onNavigate('create')}>
            <Plus
              className="w-4 h-4 text-[var(--accent)] shrink-0"
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden="true"
            />
            <span>Plan an Event</span>
          </Button>
        </div>
      </div>

      {/* Mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="grid grid-cols-4 md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] px-1.5 py-2.5 text-xs font-semibold border-b-2 text-center truncate cursor-pointer transition-colors duration-150 ${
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
