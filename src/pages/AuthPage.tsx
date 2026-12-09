import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { Button, AgentEmblem } from '../components/ui/primitives';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { SECTION_TRANSITION } from '../lib/motion';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  redirectNotice?: string;
  onSuccess: () => void;
}

export function AuthPage({ initialMode = 'login', redirectNotice, onSuccess }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();

  const hasMinLen = password.length >= 8;
  const hasLetterAndNumber = /[a-zA-Z]/.test(password) && /\d/.test(password);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setFieldErrors({});
    setFormError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const nextErrors: Record<string, string> = {};
    const trimmedEmail = email.trim();

    if (mode === 'register') {
      if (name.trim().length < 2) {
        nextErrors.name = 'Full name must be at least 2 characters.';
      }
      if (!hasMinLen || !hasLetterAndNumber) {
        nextErrors.password = 'Password must be at least 8 characters with letters and numbers.';
      }
      if (confirmPassword !== password) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    } else if (!password) {
      nextErrors.password = 'Enter your password.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setFormError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(trimmedEmail, password);
      } else {
        await register(name.trim(), trimmedEmail, password, confirmPassword);
      }
      onSuccess();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setFormError(
        err instanceof Error ? err.message : 'Unable to complete authentication. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SECTION_TRANSITION}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch max-w-5xl mx-auto py-4 sm:py-8"
    >
      {/* Left Studio Identity Panel */}
      <div className="lg:col-span-5 panel-dossier rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-8 studio-grid-bg">
        <div className="space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--accent)] font-semibold">
            Backstage OS · Access Control
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[var(--text-primary)] leading-[1.08]">
            Your private AI event production room.
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Sign in to save generated productions to your account, run Mastermind, Workhorse, and
            Devil&apos;s Advocate, and keep every event plan isolated to your workspace.
          </p>
        </div>

        <ol className="space-y-4 border-t border-[var(--border-subtle)] pt-6 text-xs">
          <li className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-lg bg-[var(--agent-mastermind-bg)] border border-[var(--agent-mastermind-border)] text-[var(--agent-mastermind)] flex items-center justify-center shrink-0">
              <AgentEmblem role="mastermind" size={16} />
            </span>
            <div>
              <div className="font-semibold text-[var(--text-primary)]">Mastermind</div>
              <div className="text-[var(--text-muted)]">Breaks briefs into prioritized tasks.</div>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-lg bg-[var(--agent-workhorse-bg)] border border-[var(--agent-workhorse-border)] text-[#9B6B1E] flex items-center justify-center shrink-0">
              <AgentEmblem role="workhorse" size={16} />
            </span>
            <div>
              <div className="font-semibold text-[var(--text-primary)]">Workhorse</div>
              <div className="text-[var(--text-muted)]">Builds schedule, budget, and checklist.</div>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-lg bg-[var(--agent-advocate-bg)] border border-[var(--agent-advocate-border)] text-[var(--agent-advocate)] flex items-center justify-center shrink-0">
              <AgentEmblem role="devils-advocate" size={16} />
            </span>
            <div>
              <div className="font-semibold text-[var(--text-primary)]">Devil&apos;s Advocate</div>
              <div className="text-[var(--text-muted)]">Audits risks and verifies revisions.</div>
            </div>
          </li>
        </ol>

        <div className="text-[11px] font-mono text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-4">
          Sessions use server-issued HttpOnly cookies via Supabase Auth.
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="lg:col-span-7 panel-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--text-primary)]">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {mode === 'login'
                ? 'Access your event workspace and Command Centre.'
                : 'Register an account to create and persist event plans.'}
            </p>
          </div>

          <div className="filter-group shrink-0" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`filter-tab ${mode === 'login' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-[var(--shadow-control)]' : ''}`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`filter-tab ${mode === 'register' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-[var(--shadow-control)]' : ''}`}
            >
              Sign Up
            </button>
          </div>
        </div>

        {redirectNotice && (
          <div className="rounded-xl bg-[var(--accent-subtle)] border border-[var(--accent-border)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
            {redirectNotice}
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--status-error-bg)] border border-[var(--status-error-border)] px-3.5 py-2.5 text-xs text-[var(--status-error)] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-name"
                className="block text-xs font-mono uppercase tracking-[0.08em] font-semibold text-[var(--text-secondary)]"
              >
                Full Name
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-[var(--text-caption)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  placeholder="Aarav Sharma"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                  className="input-field w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm rounded-xl"
                />
              </div>
              {fieldErrors.name && (
                <p id="auth-name-error" className="text-xs font-medium text-[var(--status-error)]">
                  {fieldErrors.name}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="block text-xs font-mono uppercase tracking-[0.08em] font-semibold text-[var(--text-secondary)]"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-[var(--text-caption)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                className="input-field w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm rounded-xl"
              />
            </div>
            {fieldErrors.email && (
              <p id="auth-email-error" className="text-xs font-medium text-[var(--status-error)]">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="block text-xs font-mono uppercase tracking-[0.08em] font-semibold text-[var(--text-secondary)]"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-[var(--text-caption)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                placeholder="••••••••"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                className="input-field w-full pl-10 pr-10 py-2.5 text-base sm:text-sm rounded-xl"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p id="auth-password-error" className="text-xs font-medium text-[var(--status-error)]">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {mode === 'register' && (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-mono uppercase tracking-[0.08em] font-semibold text-[var(--text-secondary)]"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[var(--text-caption)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={submitting}
                    placeholder="••••••••"
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={
                      fieldErrors.confirmPassword ? 'auth-confirm-password-error' : undefined
                    }
                    className="input-field w-full pl-10 pr-10 py-2.5 text-base sm:text-sm rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer p-1"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p
                    id="auth-confirm-password-error"
                    className="text-xs font-medium text-[var(--status-error)]"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3 flex flex-wrap gap-4 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    hasMinLen ? 'text-[var(--status-success)] font-medium' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  8+ characters
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    hasLetterAndNumber
                      ? 'text-[var(--status-success)] font-medium'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Letter &amp; number
                </span>
              </div>
            </>
          )}

          <div className="pt-2">
            <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full">
              <span>
                {submitting
                  ? mode === 'login'
                    ? 'Signing In…'
                    : 'Creating Account…'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </form>

        <div className="border-t border-[var(--border-subtle)] pt-4 text-center text-xs text-[var(--text-muted)]">
          {mode === 'login' ? (
            <>
              Need an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Create one
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </motion.section>
  );
}
