import { cn } from '@/lib/cn';

/**
 * The one loading indicator in the app: a faint full ring with a solid arc
 * turning on it. The ring is what makes it read as a spinner at a glance even
 * at 14px; an arc on its own looks like a stray icon.
 *
 * It takes the text colour, so it matches whatever it sits in — a button
 * label, a muted caption, a white switch knob. Decorative only: whatever shows
 * it must also say in words what is loading (or carry aria-busy).
 */
export function Spinner({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('size-4 shrink-0 animate-spin', className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default Spinner;
