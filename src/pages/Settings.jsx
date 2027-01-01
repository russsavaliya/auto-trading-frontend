import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  KeyRound,
  LogOut,
  Minus,
  Plus,
  Power,
  ShieldAlert,
} from 'lucide-react';
import { updateConfig, beginUpstoxLogin } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardBody, CollapsibleCard } from '@/components/ui/Card';
import InstallCard from '@/components/pwa/InstallCard';
import { Callout, ErrorBanner, LoadingState } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Switch, NumberField } from '@/components/ui/Switch';
import { formatPercent, formatMoney, formatTime } from '@/utils/format';
import { cn } from '@/lib/cn';

/**
 * Two save behaviours on one page, on purpose.
 *
 * Every switch that changes what the bot does — the bot itself, new trades,
 * each exit rule — applies one change at a time, after a confirm sheet (see
 * BotCard and ExitRulesCard): no Save button between "stop" and stopping,
 * but no stray tap either. The sheet says which book and what happens to an
 * open position before anything is sent.
 *
 * The entry rules are a form with an explicit Save. They are deliberate
 * tuning, not an emergency, and a daily cap that changed the instant a digit
 * was typed would fire a write on the way from 2 to 20 — briefly setting the
 * cap to the one value nobody wants.
 */
/**
 * The daily reconnect, and the countdown to the next one.
 *
 * Upstox retires the live access token at 03:30 IST every morning and issues
 * no refresh token for the standard grant, so this cannot be automated without
 * storing broker credentials — which this project will not do. What it CAN do
 * is make the reconnect one click and the expiry impossible to miss: on
 * 2 Sep 2026 a token died at 03:30, the first signal arrived at 09:25, and six
 * hours of orders failed with nothing anywhere saying why.
 */
function UpstoxConnection({ live }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!live) return null;

  const token = live.token || {};
  const notConfigured = token.state === 'not_configured';
  const valid = token.state === 'valid';
  const hours = token.hoursLeft;
  // Under three hours there is a real chance of the token dying before or
  // during the session, so it stops being informational and becomes a warning.
  const expiringSoon = valid && hours != null && hours < 3;

  async function connect() {
    setBusy(true);
    setErr('');
    try {
      const res = await beginUpstoxLogin();
      // A new tab rather than a redirect: losing the dashboard mid-login is
      // how you end up unsure whether the reconnect actually completed.
      window.open(res.login_url, '_blank', 'noopener');
    } catch (e) {
      setErr(e.message || 'Could not start the Upstox login');
    } finally {
      setBusy(false);
    }
  }

  const TONE = {
    valid: expiringSoon
      ? 'border-warn-line bg-warn-soft text-warn'
      : 'border-profit-line bg-profit-soft text-profit',
    expired: 'border-loss-line bg-loss-soft text-loss',
    no_token: 'border-warn-line bg-warn-soft text-warn',
    not_configured: 'border-line bg-subtle text-muted',
  };
  const LABEL = {
    valid: expiringSoon ? 'Expiring soon' : 'Connected',
    expired: 'Expired',
    no_token: 'Not connected',
    not_configured: 'Not configured',
  };

  return (
    <Card className="mb-5">
      <CardHeader
        title="Upstox connection"
        description="Live only — the token Upstox retires at 03:30 IST every day"
        actions={
          <span
            className={cn(
              'rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold whitespace-nowrap',
              TONE[token.state] || TONE.not_configured
            )}
          >
            {LABEL[token.state] || token.state}
          </span>
        }
      />
      <CardBody className="pt-3">
        {err && <p className="text-loss mb-3 text-xs">{err}</p>}

        {notConfigured ? (
          <>
            <p className="text-ink-soft text-[0.8125rem] leading-relaxed">
              Live trading needs these in the server environment before it can authenticate at all:
            </p>
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {(token.missing || []).map((m) => (
                <li key={m} className="text-muted flex items-center gap-2 text-xs">
                  <KeyRound className="text-faint size-3.5 shrink-0" aria-hidden="true" />
                  <code className="bg-subtle text-ink-soft rounded px-1.5 py-0.5">{m}</code>
                </li>
              ))}
            </ul>
            <p className="text-muted mt-3 text-xs leading-relaxed">
              Create an app in the Upstox developer console, set these, and restart the server.
            </p>
          </>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5">
              <Rate label="Account" value={token.userId || '—'} />
              <Rate label="Expires" value={token.expiresAt ? formatTime(token.expiresAt) : '—'} />
              <Rate
                label="Time left"
                value={hours == null ? '—' : hours <= 0 ? 'Expired' : `${hours}h`}
              />
              <Rate label="Master switch" value={live.enabled ? 'On' : 'Off'} />
            </dl>

            {token.lastError && (
              <p className="border-loss-line bg-loss-soft text-loss mt-3 rounded-lg border px-3 py-2 text-xs">
                Last failure: {token.lastError}
              </p>
            )}

            {!live.enabled && (
              <p className="border-line bg-subtle text-muted mt-3 rounded-lg border px-3 py-2 text-xs leading-relaxed">
                <code className="text-ink-soft">LIVE_TRADING_ENABLED</code> is off in the
                environment, so nothing goes live even with a valid token.
              </p>
            )}
          </>
        )}

        <Button
          variant="primary"
          size="md"
          className="mt-4 w-full sm:w-auto"
          onClick={connect}
          loading={busy}
          disabled={notConfigured}
        >
          {!busy && <ExternalLink className="size-3.5" aria-hidden="true" />}
          {valid ? 'Reconnect Upstox' : 'Connect Upstox'}
        </Button>
        <p className="text-faint mt-2 text-[0.6875rem] leading-relaxed">
          Opens Upstox in a new tab. Repeat every trading day — the token cannot outlive 03:30 IST
          no matter when it was issued.
        </p>
      </CardBody>
    </Card>
  );
}

/** The entry-rules form, filled from the server's values. */
function entryForm(config) {
  return {
    max_trades_per_day: String(config.max_trades_per_day),
    re_entry_cooldown_enabled: config.re_entry_cooldown_enabled,
    re_entry_cooldown_minutes: String(config.re_entry_cooldown_minutes),
  };
}

export default function Settings() {
  const { config, configError, running, refresh, applyConfig, mode, isLive } = useOutletContext();
  const { logout } = useAuth();

  // null = not editing: the form shows the server's values, and the 30s poll
  // keeps them current. The first change copies them into `draft`, and from
  // then on the poll cannot reach in and overwrite a half-typed value.
  //
  // It used to be seeded from the config in an effect and reset to null after
  // Save or Discard. When the config had already arrived, nothing re-seeded
  // it, and the whole page sat on "Reading settings…" until the next 30s poll.
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  // Paper's daily cap is not live's: a switch of book drops any edit.
  useEffect(() => {
    setDraft(null);
  }, [mode]);

  async function retry() {
    setRetrying(true);
    try {
      await refresh();
    } finally {
      setRetrying(false);
    }
  }

  if (!config) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardBody>
            {configError ? (
              <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
                <AlertTriangle className="text-loss size-5" aria-hidden="true" />
                <p className="text-ink-soft max-w-sm text-[0.8125rem] leading-relaxed">
                  Could not read the settings. {configError}
                </p>
                <Button size="md" loading={retrying} onClick={retry}>
                  Try again
                </Button>
              </div>
            ) : (
              <LoadingState className="py-10">Reading settings…</LoadingState>
            )}
          </CardBody>
        </Card>
        {/* Rendered even while the config cannot be read: with the server
            down this would otherwise be a phone with no way to log out. */}
        <AppSection onLogout={logout} />
      </div>
    );
  }

  const readOnly = config.config_source === 'env-fallback';
  const form = draft ?? entryForm(config);
  const edit = (change) => setDraft({ ...form, ...change });
  const dirty =
    String(config.max_trades_per_day) !== form.max_trades_per_day ||
    config.re_entry_cooldown_enabled !== form.re_entry_cooldown_enabled ||
    String(config.re_entry_cooldown_minutes) !== form.re_entry_cooldown_minutes;

  // Shows the server's reply — the config as it now actually is, read back
  // from the database — never the value that was sent.
  async function patch(body, setBusy) {
    setBusy(true);
    setError('');
    try {
      applyConfig(await updateConfig(body, mode));
      return true;
    } catch (err) {
      if (err.status === 401) {
        logout();
        return false;
      }
      setError(err.message || 'Could not save');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveRules() {
    // Only what was changed here: a field changed elsewhere (the other PC, the
    // database) since this edit began must not be written back over.
    const body = {};
    if (String(config.max_trades_per_day) !== form.max_trades_per_day)
      body.max_trades_per_day = Number(form.max_trades_per_day);
    if (config.re_entry_cooldown_enabled !== form.re_entry_cooldown_enabled)
      body.re_entry_cooldown_enabled = form.re_entry_cooldown_enabled;
    if (String(config.re_entry_cooldown_minutes) !== form.re_entry_cooldown_minutes)
      body.re_entry_cooldown_minutes = Number(form.re_entry_cooldown_minutes);
    const ok = await patch(body, setSaving);
    if (ok) {
      setDraft(null); // back to the server's values, which are now the saved ones
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {configError && (
        <ErrorBanner>
          Could not refresh the settings ({configError}). The values below are the last ones read.
        </ErrorBanner>
      )}

      {/* Which environment these switches belong to. Without it the page looks
          identical in both modes, and "I turned trading off" stops saying
          WHICH book stopped. */}
      <div
        className={cn(
          'mb-5 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-[0.8125rem]',
          isLive ? 'border-loss-line bg-loss-soft' : 'border-line bg-subtle/60'
        )}
      >
        <span
          aria-hidden="true"
          className={cn('size-2 shrink-0 rounded-full', isLive ? 'bg-loss' : 'bg-muted')}
        />
        <span className={isLive ? 'text-loss' : 'text-ink-soft'}>
          {isLive ? (
            <>
              <strong className="font-semibold">Live settings.</strong> These control real orders
              with real money.
            </>
          ) : (
            <>
              <strong className="text-ink font-semibold">Paper settings.</strong> Practice mode —
              switch to Live at the top to change live settings.
            </>
          )}
        </span>
      </div>

      <UpstoxConnection live={config.live} />

      {readOnly && (
        <Callout tone="warn">
          <strong className="text-ink font-semibold">Settings are not saving yet.</strong> The
          database is still missing migration 004, so these values are being read from environment
          variables and any change here will be discarded. Run{' '}
          <code className="bg-warn-soft rounded px-1 py-px text-[0.75rem]">
            sql/migrations/004_charges_and_runtime_config.sql
          </code>{' '}
          against Supabase first.
        </Callout>
      )}

      {/* ---- The bot: master switch + new trades --------------------------- */}
      <BotCard
        config={config}
        mode={mode}
        isLive={isLive}
        openCount={(running || []).length}
        applyConfig={applyConfig}
      />

      {/* ---- Entry gates -------------------------------------------------- */}
      <Card className="mb-5">
        <CardHeader
          title="Entry rules"
          description="What is allowed to open a position. Exits are never gated by these."
        />
        <CardBody className="pt-1">
          <NumberField
            id="max-trades"
            label="Max trades per day"
            description="Per symbol, counted on the IST day. 0 removes the cap entirely."
            value={form.max_trades_per_day}
            min={0}
            max={50}
            suffix="trades"
            disabled={readOnly}
            onChange={(v) => edit({ max_trades_per_day: v })}
          />

          <div className="border-line border-t">
            <Switch
              id="cooldown-enabled"
              checked={form.re_entry_cooldown_enabled}
              disabled={readOnly}
              onChange={(v) => edit({ re_entry_cooldown_enabled: v })}
              label="Re-entry cooldown"
              description="After a stop-loss, trailing-stop or time-stop exit, block a new entry on the SAME side for a while. This is not based on profit or loss — a winning trailing-stop exit blocks exactly the same as a losing one. A reversal to the other side is always allowed immediately."
            />
          </div>

          {form.re_entry_cooldown_enabled && (
            <div className="border-line border-t">
              <NumberField
                id="cooldown-minutes"
                label="Cooldown length"
                description="0 has the same effect as switching the cooldown off."
                value={form.re_entry_cooldown_minutes}
                min={0}
                max={240}
                suffix="minutes"
                disabled={readOnly}
                onChange={(v) => edit({ re_entry_cooldown_minutes: v })}
              />
            </div>
          )}

          <div className="border-line mt-2 flex items-center justify-between gap-3 border-t pt-4">
            <span className="text-muted text-xs">
              {saved && !dirty ? (
                <span className="text-profit inline-flex items-center gap-1.5 font-medium">
                  <Check className="size-3.5" aria-hidden="true" />
                  Saved
                </span>
              ) : dirty ? (
                'Unsaved changes'
              ) : (
                'Up to date'
              )}
            </span>
            <div className="flex items-center gap-2">
              {dirty && (
                <Button size="md" onClick={() => setDraft(null)} disabled={saving}>
                  Discard
                </Button>
              )}
              <Button
                variant="primary"
                size="md"
                onClick={saveRules}
                loading={saving}
                disabled={!dirty || readOnly}
              >
                Save changes
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>

      <ExitRulesCard config={config} mode={mode} isLive={isLive} applyConfig={applyConfig} />

      {/* ---- Why the cap exists ------------------------------------------- */}
      <CollapsibleCard
        className="mb-5"
        title="Why the cap is 2"
        description="Measured, not chosen by feel · tap to read"
      >
        <CardBody className="pt-3">
          <p className="text-ink-soft text-[0.8125rem] leading-relaxed">
            Per-trade expectancy is negative in two independent samples, so fewer trades is better
            arithmetically. The effect was monotonic in both measurement windows:
          </p>
          <div className="scroll-x mt-3 -mx-4 px-4 sm:-mx-5 sm:px-5">
            <table className="tnum w-full text-[0.8125rem]">
              <thead>
                <tr className="border-line border-b">
                  <th className="text-muted py-2 pr-3 text-left text-[0.6875rem] font-medium tracking-wide uppercase">
                    Cap
                  </th>
                  <th className="text-muted py-2 px-3 text-right text-[0.6875rem] font-medium tracking-wide uppercase whitespace-nowrap">
                    6–21 Aug
                  </th>
                  <th className="text-muted py-2 pl-3 text-right text-[0.6875rem] font-medium tracking-wide uppercase whitespace-nowrap">
                    17–21 Aug
                  </th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['No cap', -8859, 4202],
                  ['3 / day', -4545, 4368],
                  ['2 / day', 795, 5459],
                  ['1 / day', 5444, 7770],
                ].map(([label, a, b]) => (
                  <tr key={label} className="border-line border-b last:border-b-0">
                    <td className="text-ink-soft py-2 pr-3">{label}</td>
                    <td className={`py-2 px-3 text-right font-medium ${a >= 0 ? 'text-profit' : 'text-loss'}`}>
                      {formatMoney(a)}
                    </td>
                    <td className={`py-2 pl-3 text-right font-medium ${b >= 0 ? 'text-profit' : 'text-loss'}`}>
                      {formatMoney(b)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-muted mt-3 flex items-start gap-2 text-xs leading-relaxed">
            <ShieldAlert className="text-warn mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span>
              1/day scores best but is the extreme end of the sweep and the most likely to be
              over-fit — and it yields only ~20 trades a month to learn from. 2 keeps a margin and
              collects twice the evidence.
            </span>
          </p>
        </CardBody>
      </CollapsibleCard>

      {/* ---- Rate card ---------------------------------------------------- */}
      {config.rates && (
      <CollapsibleCard
        title="Charge rates"
        description="Brokerage, taxes and fees used by the Report page · tap to see"
      >
        <CardBody className="pt-3">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
            <Rate label="Brokerage (bot order)" value={`${formatMoney(config.rates.brokeragePerOrder, { showSign: false })} / order`} />
            <Rate label="Brokerage (you sell in Upstox)" value={`${formatMoney(config.rates.manualBrokeragePerOrder, { showSign: false })} / order`} />
            <Rate label="STT (sell leg)" value={formatPercent(config.rates.sttSellPct)} />
            <Rate label="Exchange txn" value={formatPercent(config.rates.exchangeTxnPct)} />
            <Rate label="SEBI" value={`${formatMoney(config.rates.sebiPerCrore, { showSign: false })} / crore`} />
            <Rate label="IPFT" value={`${formatMoney(config.rates.ipftPerCrore, { showSign: false })} / crore`} />
            <Rate label="GST (on fees)" value={formatPercent(config.rates.gstPct)} />
            <Rate label="Stamp duty (buy leg)" value={formatPercent(config.rates.stampDutyBuyPct)} />
          </dl>
          <p className="text-muted mt-4 flex items-start gap-2 text-xs leading-relaxed">
            <AlertTriangle className="text-warn mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Checked against real Upstox charges on 30 Dec 2026. The bot order rate is an Upstox
              offer for API orders, confirmed until 31 March 2027. After that it may go back to the
              normal rate, so check a contract note then. Orders you place in the Upstox app cost
              ₹30 on the Plus plan.
            </span>
          </p>
        </CardBody>
      </CollapsibleCard>
      )}

      <AppSection onLogout={logout} />
    </div>
  );
}

/**
 * The bot's master switch (app_config.trading_enabled) and the narrower
 * "new trades" switch (entries_enabled), per environment.
 *
 * Bot OFF: the bot does nothing in this book — no new trades, no exit of any
 * kind, no square-off; signals are only logged. The owner's call (27 Nov
 * 2026): he wants to be able to run the book himself. One thing still
 * runs: once a minute the bridge asks Upstox whether a live position is still
 * held. It places no order — it only records a position closed in the Upstox
 * app, so the bot does not wake up believing it still holds it.
 *
 * New trades OFF is the gentle stop: nothing new opens, but an open position
 * is still closed by the exit rules, the Pine exit and the square-off.
 */
function BotCard({ config, mode, isLive, openCount, applyConfig }) {
  const { logout } = useAuth();
  // Only `open` flips on close, so the sheet keeps its words while it slides away.
  const [confirm, setConfirm] = useState({ open: false, action: null });
  const [saving, setSaving] = useState(null);
  const [err, setErr] = useState('');

  const env = isLive ? 'Live' : 'Paper';
  const squareOff = config.exit?.square_off_ist || '15:20';
  const botOn = config.trading_enabled === true;
  // null before migration 001: the switch does not exist on that database.
  const entriesKnown = config.entries_enabled !== null && config.entries_enabled !== undefined;
  const entriesOn = config.entries_enabled !== false;
  // Paper keeps its square-off with the bot off: no broker would close a
  // paper position, and it would block that book for days.
  const openNote =
    openCount > 0
      ? isLive
        ? `${openCount === 1 ? 'A position is' : `${openCount} positions are`} open now — the bot will not close ${openCount === 1 ? 'it' : 'them'}.`
        : `${openCount === 1 ? 'A position is' : `${openCount} positions are`} open now — only the ${squareOff} square-off or Close now will close ${openCount === 1 ? 'it' : 'them'}.`
      : null;
  const offSummary = isLive
    ? `no trades, no exits, no ${squareOff} square-off`
    : `no trades and no exit rules; the ${squareOff} square-off still closes a paper position`;

  function ask(field, next) {
    setErr('');
    setConfirm({ open: true, action: { field, next } });
  }

  function dismiss() {
    if (!saving) setErr('');
    setConfirm((c) => ({ ...c, open: false }));
  }

  async function apply() {
    const { field, next } = confirm.action;
    setSaving(field);
    setErr('');
    try {
      applyConfig(await updateConfig({ [field]: next }, mode));
      setConfirm((c) => ({ ...c, open: false }));
    } catch (e) {
      if (e.status === 401) {
        logout();
        return;
      }
      setErr(e.message || 'Could not save');
    } finally {
      setSaving(null);
    }
  }

  function confirmCopy(action) {
    if (!action) return null;
    const { field, next } = action;
    if (field === 'trading_enabled') {
      return next
        ? {
            title: `Turn the bot on in ${env}?`,
            confirmLabel: 'Turn on',
            danger: false,
            body: (
              <p>
                {entriesKnown && !entriesOn
                  ? 'The bot runs every exit rule that is on again. New trades stay paused until you allow them below.'
                  : `The bot takes signals and places ${isLive ? 'real ' : ''}orders again, and runs every exit rule that is on.`}
                {openCount > 0 && ' The exit rules act on the open position right away.'}
              </p>
            ),
          }
        : {
            title: `Turn the bot off in ${env}?`,
            confirmLabel: 'Turn off',
            danger: isLive,
            body: (
              <>
                {isLive ? (
                  <p>
                    The bot will do nothing in Live: no new trades, no stop loss, trailing stop, time
                    stop or Pine exit, and no {squareOff} square-off. Signals are only logged.
                  </p>
                ) : (
                  <p>
                    The bot will take no new paper trades and run no stop loss, trailing stop, time
                    stop or Pine exit. Signals are only logged. The {squareOff} square-off still closes
                    a paper position — nothing is held overnight.
                  </p>
                )}
                <p className="mt-2">
                  {isLive ? 'You handle everything in Upstox.' : 'Use Close now on Home to close earlier.'}
                  {openNote && <strong className="text-ink font-semibold"> {openNote}</strong>}
                </p>
              </>
            ),
          };
    }
    return next
      ? {
          title: `Allow new trades in ${env}?`,
          confirmLabel: 'Allow',
          danger: false,
          body: <p>The bot takes the next entry signal again.</p>,
        }
      : {
          title: `Stop new trades in ${env}?`,
          confirmLabel: 'Stop new trades',
          danger: false,
          body: (
            <p>
              No new trade will open. An open position is still closed by the exit rules, the Pine
              exit and the {squareOff} square-off.
            </p>
          ),
        };
  }

  const sheet = confirmCopy(confirm.action);
  const lockedFor = (field) => saving !== null && saving !== field;

  return (
    <Card className="mb-5">
      <CardHeader
        title="Bot"
        description="Turn the whole bot off, or only stop new trades. Each change asks first."
      />
      <CardBody className="pt-1">
        <Switch
          id="trading-enabled"
          tone="danger"
          checked={config.trading_enabled}
          busy={saving === 'trading_enabled'}
          disabled={lockedFor('trading_enabled')}
          onChange={(v) => ask('trading_enabled', v)}
          label={botOn ? 'Bot is ON' : 'Bot is OFF'}
          description={
            botOn
              ? 'Takes signals, places orders and runs the exit rules.'
              : `Off in ${env}: ${offSummary}. Signals are only logged.`
          }
        />
        {!botOn && (
          <div className="border-loss-line bg-loss-soft text-loss mt-1 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed">
            <Power className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {openNote
                ? `${openNote}${isLive ? ' Close it in Upstox, or with Close now on Home.' : ''}`
                : 'Nothing is open. Turn the bot on when you want it to trade again.'}
            </span>
          </div>
        )}

        {/* Shown with the bot off too, so a pause set earlier stays visible
            before the bot is turned back on. */}
        {entriesKnown && (
          <div className="border-line border-t">
            <Switch
              id="entries-enabled"
              checked={entriesOn}
              busy={saving === 'entries_enabled'}
              disabled={lockedFor('entries_enabled')}
              onChange={(v) => ask('entries_enabled', v)}
              label="New trades"
              description={
                entriesOn
                  ? 'The bot may open new trades.'
                  : `Paused: no new trades. An open position is still closed by the exit rules and the ${squareOff} square-off.`
              }
            />
          </div>
        )}

        {/* A save that failed after its sheet was closed reports here. */}
        {err && !confirm.open && (
          <p
            role="alert"
            className="border-loss-line bg-loss-soft text-loss mt-3 rounded-lg border px-3 py-2 text-xs leading-relaxed"
          >
            Not saved: {err}
          </p>
        )}
      </CardBody>

      <ConfirmSheet
        open={confirm.open}
        title={sheet?.title ?? ''}
        confirmLabel={sheet?.confirmLabel ?? 'Confirm'}
        danger={sheet?.danger}
        busy={saving !== null}
        error={err}
        onConfirm={apply}
        onCancel={dismiss}
      >
        {sheet?.body}
      </ConfirmSheet>
    </Card>
  );
}

/**
 * The automatic exits, one switch each, per environment.
 *
 * Every switch is ON by default — that is exactly how the bridge traded
 * before these existed. A rule switched OFF never closes a position in this
 * environment; the owner closes it by hand (Home → Close now). The 15:20
 * square-off has no switch on purpose: nothing is ever held overnight.
 *
 * No Save button (the owner's call, 27 Nov 2026). Each change — a switch or
 * the stop level — asks first in a confirm sheet and is saved the moment it
 * is confirmed: a stray tap changes nothing, and a confirmed change is never
 * left waiting on a button further down the page. The monitor reads these on
 * every check, so a change also acts on a position that is already open.
 */
function ExitRulesCard({ config, mode, isLive, applyConfig }) {
  const { logout } = useAuth();
  const exit = config?.exit;
  // Only `open` flips on close, so the sheet keeps its words while it slides away.
  const [confirm, setConfirm] = useState({ open: false, action: null });
  const [level, setLevel] = useState(12);
  // The field being saved right now, or null.
  const [saving, setSaving] = useState(null);
  const [err, setErr] = useState('');

  // Older backends do not send this block; the card simply does not exist.
  if (!exit) return null;

  const readOnly = exit.source !== 'db';
  // With the bot off no exit rule acts in this book, whatever its switch says.
  const botOff = config.trading_enabled === false;
  const appliesWhen = botOff
    ? 'The bot is off, so this applies once it is turned on again.'
    : 'Applies right away, also to a position that is open now.';
  const env = isLive ? 'Live' : 'Paper';
  const book = env.toLowerCase();
  const squareOff = exit.square_off_ist;
  const anyOff =
    !exit.stop_loss_enabled || !exit.trailing_enabled || !exit.time_stop_enabled || !exit.signal_exit_enabled;

  const RULES = {
    stopLoss: {
      field: 'exit_stop_loss_enabled',
      name: 'stop loss',
      on: exit.stop_loss_enabled,
      whenOn: `A ${book} position closes when the option closes ${exit.stop_loss_pct}% below the price at the alert.`,
    },
    trailing: {
      field: 'exit_trailing_enabled',
      name: 'trailing stop',
      on: exit.trailing_enabled,
      whenOn: `Once the option is ${exit.trail_arm_pct}% up, a ${book} position closes on a ${exit.trail_pct}% fall from its best price.`,
    },
    timeStop: {
      field: 'exit_time_stop_enabled',
      name: 'time stop',
      on: exit.time_stop_enabled,
      whenOn: `A ${book} position closes ${exit.max_hold_minutes} minutes after entry, win or lose.`,
    },
    signal: {
      field: 'exit_signal_enabled',
      name: 'Pine exit signal',
      on: exit.signal_exit_enabled,
      whenOn: `A CALL_EXIT / PUT_EXIT alert from TradingView closes the ${book} position.`,
    },
  };

  function askSwitch(rule, next) {
    setErr('');
    setConfirm({ open: true, action: { type: 'switch', rule, next } });
  }

  function askLevel() {
    setErr('');
    setLevel(exit.stop_loss_pct);
    setConfirm({ open: true, action: { type: 'level', from: exit.stop_loss_pct } });
  }

  // Closing is always allowed, even mid-save: the save carries on, the switch
  // shows it, and an error then appears on the card instead of in the sheet.
  function dismiss() {
    if (!saving) setErr('');
    setConfirm((c) => ({ ...c, open: false }));
  }

  async function apply() {
    const { action } = confirm;
    const field = action.type === 'level' ? 'stop_loss_pct' : action.rule.field;
    const value = action.type === 'level' ? level : action.next;
    setSaving(field);
    setErr('');
    try {
      applyConfig(await updateConfig({ [field]: value }, mode));
      setConfirm((c) => ({ ...c, open: false }));
    } catch (e) {
      if (e.status === 401) {
        logout();
        return;
      }
      setErr(e.message || 'Could not save');
    } finally {
      setSaving(null);
    }
  }

  function confirmCopy(action) {
    if (!action) return null;
    if (action.type === 'level') {
      return {
        title: `Change the stop loss level in ${env}?`,
        confirmLabel: `Set ${level}%`,
        confirmDisabled: level === action.from,
        danger: false,
        body: (
          <>
            <p>
              A {book} position closes when the option closes this far below the price at the
              alert. Now {action.from}%.
            </p>
            <LevelPicker value={level} onChange={setLevel} disabled={saving !== null} />
            <p className="text-muted mt-3 text-xs">{appliesWhen}</p>
          </>
        ),
      };
    }
    const { rule, next } = action;
    return {
      title: `Turn ${next ? 'on' : 'off'} ${rule.name} in ${env}?`,
      confirmLabel: next ? 'Turn on' : 'Turn off',
      confirmDisabled: false,
      // Switching a protection off with real money is the one to stop and read.
      danger: !next && isLive,
      body: next ? (
        <p>
          {rule.whenOn} {appliesWhen}
        </p>
      ) : (
        <p>
          The {rule.name} will no longer close a {book} position. Watch it yourself and use{' '}
          <strong className="text-ink font-semibold">Close now</strong> on Home when you want out.
          Everything still closes at {squareOff}.
        </p>
      ),
    };
  }

  const sheet = confirmCopy(confirm.action);

  // One change at a time: while one saves, the others wait for it.
  const lockedFor = (field) => readOnly || (saving !== null && saving !== field);

  function ruleSwitch(rule, id, label, description) {
    return (
      <Switch
        id={id}
        checked={rule.on}
        busy={saving === rule.field}
        disabled={lockedFor(rule.field)}
        onChange={(next) => askSwitch(rule, next)}
        label={label}
        description={description}
      />
    );
  }

  return (
    <Card className="mb-5">
      <CardHeader
        title="Exit rules"
        description={`What closes an open ${book} position automatically. Each change asks first, then applies right away. The ${squareOff} square-off always runs.`}
      />
      <CardBody className="pt-1">
        {botOff && (
          <Callout tone="warn" className="mt-3">
            <strong className="text-ink font-semibold">The bot is off in {env}.</strong> No exit rule
            closes a position until it is turned on again (Bot, above).
          </Callout>
        )}
        {readOnly && (
          <Callout tone="warn" className="mt-3">
            <strong className="text-ink font-semibold">Exit switches are not saving yet.</strong> The
            database is missing migration 008, so every exit is on and cannot be changed here. Run{' '}
            <code className="bg-warn-soft rounded px-1 py-px text-[0.75rem]">
              sql/migrations/008_exit_switches.sql
            </code>{' '}
            against Supabase first.
          </Callout>
        )}

        {ruleSwitch(
          RULES.stopLoss,
          'exit-stop-loss',
          'Stop loss',
          'Closes the position when the option closes this far below the price at the alert (1-minute candle close).'
        )}
        {exit.stop_loss_enabled && (
          <div className="border-line flex items-start justify-between gap-4 border-t py-3.5">
            <div className="min-w-0">
              <p className="text-ink text-[0.8125rem] leading-tight font-medium">Stop loss level</p>
              <p className="text-muted mt-1 text-xs leading-relaxed">
                Percent below the entry reference. Server default {exit.stop_loss_pct_default}%.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <span className="text-ink-soft tnum text-sm font-semibold">{exit.stop_loss_pct}%</span>
              <Button
                size="sm"
                onClick={askLevel}
                loading={saving === 'stop_loss_pct'}
                disabled={lockedFor('stop_loss_pct')}
              >
                Change
              </Button>
            </div>
          </div>
        )}

        <div className="border-line border-t">
          {ruleSwitch(
            RULES.trailing,
            'exit-trailing',
            'Trailing stop',
            `Arms once the option is ${exit.trail_arm_pct}% up, then closes on a ${exit.trail_pct}% fall from its best price — never below break-even.`
          )}
        </div>

        <div className="border-line border-t">
          {ruleSwitch(
            RULES.timeStop,
            'exit-time-stop',
            'Time stop',
            `Closes every position ${exit.max_hold_minutes} minutes after entry, win or lose. The best exit in the paper book's history.`
          )}
        </div>

        <div className="border-line border-t">
          {ruleSwitch(
            RULES.signal,
            'exit-signal',
            'Pine exit signal',
            'Closes the position when TradingView sends CALL_EXIT / PUT_EXIT (score weakened or flipped).'
          )}
        </div>

        {/* A save that failed after its sheet was closed reports here. */}
        {err && !confirm.open && (
          <p
            role="alert"
            className="border-loss-line bg-loss-soft text-loss mt-3 rounded-lg border px-3 py-2 text-xs leading-relaxed"
          >
            Not saved: {err}
          </p>
        )}

        {anyOff && (
          <div
            className={cn(
              'mt-3 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs leading-relaxed',
              isLive ? 'border-loss-line bg-loss-soft text-loss' : 'border-warn-line bg-warn-soft text-ink-soft'
            )}
          >
            <ShieldAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span>
              A rule that is off never closes a {book} position. Watch it yourself and use{' '}
              <strong className="font-semibold">Close now</strong> on Home when you want out. While a
              position is open, new signals are ignored. Everything still closes at {squareOff}.
            </span>
          </div>
        )}

        <details className="group mt-4">
          <summary className="text-muted cursor-pointer text-xs font-medium select-none">
            What the data says about switching these off
          </summary>
          <div className="text-ink-soft mt-2 flex flex-col gap-1.5 text-xs leading-relaxed">
            <p>
              Measured on 19 Nov 2026 over 18 months of signals (modelled option prices) and the
              real November candles, one trade a day, after charges — and rechecked on 27 Nov on
              two earlier years (Jun 2023 – May 2025):
            </p>
            <ul className="ml-4 list-disc space-y-1">
              <li>
                <strong className="text-ink font-medium">Time stop off:</strong> much worse everywhere
                (18 months −₹60k vs −₹22k). Keep it on.
              </li>
              <li>
                <strong className="text-ink font-medium">Trailing stop off:</strong> worse over 18 months,
                better only in trend months. Keep it on.
              </li>
              <li>
                <strong className="text-ink font-medium">Stop loss and Pine exit both off</strong> (time
                stop and trail do all the work): better over these 18 months, but worse than the
                shipped rules in both earlier years tested (2023–24 and 2024–25). Dropped.
              </li>
              <li>
                <strong className="text-ink font-medium">Stop loss off alone:</strong> worse than the
                shipped rules in both earlier years. Keep it on.
              </li>
              <li>
                <strong className="text-ink font-medium">Stop loss level:</strong> 10–16% all give about
                the same result. It is not where the money is.
              </li>
            </ul>
          </div>
        </details>
      </CardBody>

      <ConfirmSheet
        open={confirm.open}
        title={sheet?.title ?? ''}
        confirmLabel={sheet?.confirmLabel ?? 'Confirm'}
        confirmDisabled={sheet?.confirmDisabled}
        danger={sheet?.danger}
        busy={saving !== null}
        error={err}
        onConfirm={apply}
        onCancel={dismiss}
      >
        {sheet?.body}
      </ConfirmSheet>
    </Card>
  );
}

/**
 * The stop level, picked without a keyboard — on a phone the keyboard would
 * cover the sheet's buttons. −/+ move one point; the slider covers the range.
 */
function LevelPicker({ value, onChange, disabled, min = 5, max = 40 }) {
  return (
    <div className="border-line bg-subtle/60 mt-4 rounded-xl border p-4">
      <div className="flex items-center justify-between gap-3">
        <Button
          aria-label="Lower the stop loss level by 1"
          className="size-11 rounded-full px-0"
          onClick={() => onChange(Math.max(min, Math.ceil(value) - 1))}
          disabled={disabled || value <= min}
        >
          <Minus className="size-4" aria-hidden="true" />
        </Button>
        <output aria-live="polite" className="text-ink tnum text-3xl font-semibold tracking-tight">
          {value}%
        </output>
        <Button
          aria-label="Raise the stop loss level by 1"
          className="size-11 rounded-full px-0"
          onClick={() => onChange(Math.min(max, Math.floor(value) + 1))}
          disabled={disabled || value >= max}
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Stop loss level"
        className="accent-ink mt-4 block w-full"
      />
      <div className="text-muted tnum mt-1 flex justify-between text-[0.6875rem]">
        <span>{min}%</span>
        <span>{max}%</span>
      </div>
    </div>
  );
}

/**
 * The phone's account area: install-as-app (renders nothing where the browser
 * cannot install) and Log out, which on a phone lives here rather than in the
 * header. From `sm` the header carries Log out again, so the button hides.
 */
function AppSection({ onLogout }) {
  return (
    <div className="mt-5">
      <InstallCard className="mb-5" />
      <Button size="lg" onClick={onLogout} className="sm:hidden">
        <LogOut className="size-4" aria-hidden="true" />
        Log out
      </Button>
    </div>
  );
}

function Rate({ label, value }) {
  return (
    <div className="border-line flex items-baseline justify-between gap-3 border-b pb-2">
      <dt className="text-muted text-xs">{label}</dt>
      <dd className="text-ink tnum text-[0.8125rem] font-medium whitespace-nowrap">{value}</dd>
    </div>
  );
}
