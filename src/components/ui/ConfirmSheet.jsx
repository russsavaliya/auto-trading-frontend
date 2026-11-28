import { cn } from '@/lib/cn';
import { Button } from './Button';
import { Sheet } from './Sheet';

/**
 * "Are you sure?" before a change that acts on positions. Built on Sheet, so
 * it behaves like the trade details: it slides up from the bottom on a phone
 * and opens as a centred dialog from `md` up; Back, Escape, the X and a tap on
 * the dimmed page all close it.
 *
 * Two buttons at thumb height: Cancel, and the change itself. `danger` paints
 * the change red — for switching a protection off with real money.
 *
 * While `busy` the change is on its way. Cancel is disabled then, because it
 * could no longer cancel anything; closing the sheet is still allowed and the
 * caller carries on showing the save (and any error) on its own screen. An
 * `error` keeps the sheet open with the reason, so a retry or a cancel is made
 * knowing nothing changed.
 *
 * `open` is owned by the caller. Keep the content while closing (flip only
 * `open`) or the words disappear before the slide-out finishes.
 */
export function ConfirmSheet({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  error = '',
  confirmDisabled = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      label={title}
      header={
        <h2 className="text-ink text-base leading-snug font-semibold tracking-tight">{title}</h2>
      }
    >
      <div className="px-5 pt-4 pb-5">
        <div className="text-ink-soft text-[0.8125rem] leading-relaxed">{children}</div>

        {error && (
          <p
            role="alert"
            className="border-loss-line bg-loss-soft text-loss mt-4 rounded-lg border px-3 py-2 text-xs leading-relaxed"
          >
            Not saved: {error}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Button size="lg" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            size="lg"
            variant="primary"
            onClick={onConfirm}
            loading={busy}
            disabled={confirmDisabled}
            className={cn(danger && 'bg-loss hover:bg-loss/90 active:bg-loss')}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

export default ConfirmSheet;
