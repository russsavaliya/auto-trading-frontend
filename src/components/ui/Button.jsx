import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

const VARIANTS = {
  // The ink fill is the single "do the thing" button — sign in, submit.
  primary: 'bg-ink text-canvas hover:bg-ink-soft active:bg-ink shadow-card',
  // Everything reversible: pagination, log out, clear a filter.
  secondary:
    'bg-surface text-ink-soft border border-line hover:bg-subtle hover:border-line-strong active:bg-subtle-strong',
  ghost: 'text-muted hover:bg-subtle hover:text-ink',
};

// How a variant looks when it cannot be pressed. Kept apart from VARIANTS so a
// button that is busy (below) can skip it.
const DISABLED = {
  primary: 'disabled:bg-faint',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-[0.8125rem] gap-2',
  lg: 'h-11 w-full px-4 text-sm gap-2',
};

const SPINNER_SIZES = {
  sm: 'size-3.5',
  md: 'size-3.5',
  lg: 'size-4',
};

/**
 * `loading` is for the wait after a press: the button shows a spinner and
 * cannot be pressed again, but keeps its colour. A greyed-out button reads as
 * "not allowed"; a working one has to read as "on it".
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled = false,
  className,
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-medium transition-colors',
        loading ? 'cursor-wait' : 'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANTS[variant] ?? VARIANTS.secondary,
        !loading && DISABLED[variant],
        SIZES[size] ?? SIZES.md,
        className
      )}
      {...props}
    >
      {loading && <Spinner className={SPINNER_SIZES[size] ?? SPINNER_SIZES.md} />}
      {children}
    </button>
  );
}
