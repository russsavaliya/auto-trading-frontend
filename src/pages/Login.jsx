import { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { LogoMark } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function Login() {
  const { login } = useAuth();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    // Enter in the field submits too, so the disabled button alone does not
    // stop a second request.
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      // On success the router swaps this page for the dashboard, so the
      // spinner simply runs until then.
      await login(password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="bg-canvas relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-8">
      {/* A single soft wash behind the card. On a near-white canvas this is
          enough to give the page a centre of gravity; a stronger gradient
          starts competing with the card's own hairline. */}
      <div
        aria-hidden="true"
        className="from-brand-soft pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b to-transparent"
      />

      <form
        onSubmit={handleSubmit}
        className="border-line bg-surface shadow-raised relative w-full max-w-sm rounded-2xl border p-6 sm:p-8"
      >
        <LogoMark className="size-10 sm:size-11" />

        <h1 className="text-ink mt-4 text-lg font-semibold tracking-tight sm:mt-5">
          Trading Admin
        </h1>
        <p className="text-muted mt-1 text-[0.8125rem]">
          Enter the admin password to continue.
        </p>

        <div className="mt-6">
          <label htmlFor="password" className="text-ink-soft mb-1.5 block text-xs font-medium">
            Password
          </label>
          <div className="relative">
            <Lock
              className="text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoFocus
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="••••••••"
              className="pr-11 pl-9"
              value={password}
              // Read-only, not disabled, while the password is checked: a
              // disabled field loses focus, and after a wrong password the
              // phone keyboard would then have to be summoned again.
              readOnly={busy}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'login-error' : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              // Keeps focus — and the phone keyboard — in the field while the
              // eye is tapped.
              onMouseDown={(e) => e.preventDefault()}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              aria-controls="password"
              title={showPassword ? 'Hide password' : 'Show password'}
              className="text-muted hover:text-ink active:text-ink absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg transition-colors"
            >
              {showPassword ? (
                <EyeOff className="size-[1.125rem]" aria-hidden="true" />
              ) : (
                <Eye className="size-[1.125rem]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <p id="login-error" role="alert" className="text-loss mt-2.5 flex items-center gap-1.5 text-xs">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" className="mt-6" loading={busy}>
          {busy ? (
            'Signing in…'
          ) : (
            <>
              Sign in
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </Button>

        <p className="text-faint mt-5 text-center text-[0.6875rem] leading-relaxed sm:mt-6">
          Paper and live trading through Upstox. Live orders use real money.
        </p>
      </form>
    </div>
  );
}
