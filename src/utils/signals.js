/**
 * How to read a signal, from TradingView or the bot's own at 09:20: what it
 * asked for and what the bridge did with it. Shared by the Signals table and
 * the Home status card so the same alert can never be described two different
 * ways.
 *
 * A rejection is normal and often correct — a duplicate alert, an entry past
 * the 14:45 cutoff, a signal arriving while already in a position — but you
 * can only tell "working as designed" from "silently broken" if the reason is
 * legible. So known reasons get a plain-English gloss and are grouped by
 * whether they represent a fault.
 */

const REASONS = {
  duplicate_alert_id: ['Duplicate alert', false],
  // The backend sends duplicate_time_window; the old key is kept for any
  // older rows.
  duplicate_time_window: ['Duplicate (inside dedupe window)', false],
  duplicate_within_window: ['Duplicate (inside dedupe window)', false],
  trading_disabled: ['Bot was off — nothing was done', false],
  entries_disabled: ['New trades were paused in Settings', false],
  past_entry_cutoff: ['Too late in the day for a new trade', false],
  market_closed: ['Market was closed', false],
  missing_trade_reference: ['No linked trade to exit', true],
  signal_exit_disabled: ['Pine exit is switched off in Settings', false],
  // The bot's own 09:20 signal never goes to live.
  paper_only_signal: ['This signal trades on paper only', false],
};

/** [plain-English reason, isFault] — or null when there is no reason. */
export function glossReason(reason) {
  if (!reason) return null;
  const exact = REASONS[reason];
  if (exact) return exact;

  // Reasons that carry detail after a prefix, e.g. "invalid_state: already IN_CALL".
  // The daily cap and the re-entry cooldown are the system working correctly,
  // not faults — they are the rules that keep trade count down, which is the
  // one intervention measured to help in every sample. They must read as
  // "skipped on purpose", never as an error.
  if (reason.startsWith('daily_cap_reached')) {
    const n = reason.match(/(\d+) of (\d+)/);
    return [n ? `Daily limit — ${n[2]} trades already taken` : 'Daily limit reached', false];
  }
  if (reason.startsWith('re_entry_cooldown')) {
    const why = reason.match(/: (\w+) on trade/);
    return [why ? `Cooling off after ${why[1].replace('_', ' ')}` : 'Re-entry cooldown', false];
  }
  if (reason.startsWith('past_entry_cutoff')) return ['Too late in the day for a new trade', false];
  if (reason.startsWith('invalid_state')) {
    if (reason.includes('not in position')) return ['No open trade to close', false];
    if (reason.includes('already')) return ['Already in a trade', false];
    return [reason.replace('invalid_state: ', 'Wrong state — '), false];
  }
  // The bot's own 09:20 signal, on a morning without a trade.
  if (reason.startsWith('no_signal')) return ['No clear direction at 09:20 — no trade today', false];
  if (reason.startsWith('own_signal_failed'))
    return [reason.replace('own_signal_failed: ', 'No 09:20 trade today — '), true];
  if (reason.startsWith('live_disabled')) return ['Live trading is switched off', false];
  if (reason.startsWith('live_no_valid_token')) return ['Upstox not connected today', true];
  if (reason.startsWith('live_not_configured')) return ['Live trading is not set up', true];
  if (reason.startsWith('instrument_resolution_failed'))
    return ['Could not find the option contract', true];
  if (reason.startsWith('order_failed') || reason.startsWith('exit_order_failed'))
    return ['Broker rejected the order', true];
  // Upstox took the order, then refused it (e.g. not enough funds).
  if (reason.startsWith('order_rejected_by_broker')) {
    const funds = /fund|margin/i.test(reason);
    return [funds ? 'Upstox rejected the buy — not enough funds' : 'Upstox rejected the buy — nothing was bought', true];
  }
  if (reason.startsWith('exit_rejected_by_broker'))
    return ['Upstox rejected the sell — the position is still open', true];
  if (reason.startsWith('entry_never_filled'))
    return ['Upstox never filled the buy — nothing to sell', true];
  if (reason.startsWith('live_position_unconfirmed'))
    return ['Could not confirm the position with Upstox — no sell sent', true];
  if (reason.startsWith('exit_retry_wait'))
    return ['Upstox rejected the last sell — waiting before trying again', true];
  if (reason.startsWith('nothing_to_close')) return ['No open trade to close', false];
  if (reason === 'invalid_secret') return ['Wrong webhook secret', true];
  if (reason.startsWith('validation_failed')) return ['Alert message was not valid', true];
  if (reason.startsWith('unhandled_error')) return ['Unexpected error', true];
  return [reason, true];
}

/**
 * The result in the environment being viewed. The API projects each mode's
 * result onto outcome_*; `processed`/`reason` are always the PAPER result, so
 * reading them directly would show paper's outcome on the live screen.
 */
export function logOutcome(log) {
  return {
    processed: log.outcome_processed ?? log.processed,
    reason: log.outcome_reason ?? log.reason,
  };
}

/** "CALL entry" / "PUT exit". */
export function signalLabel(signalType) {
  if (!signalType) return 'Signal';
  const [side, kind] = signalType.split('_');
  return `${side} ${kind === 'EXIT' ? 'exit' : 'entry'}`;
}
