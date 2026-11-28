import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useAuth } from '@/context/AuthContext';
import {
  fetchPnlSummary,
  fetchPnlDaily,
  fetchRunningTrades,
  fetchPositions,
  fetchWebhookLogs,
  fetchConfig,
} from '@/api';
import { ErrorBanner, LoadingState } from '@/components/ui/Feedback';
import { useTradingMode } from '@/hooks/useTradingMode';
import { LogoMark } from './Logo';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import MobileNav from './MobileNav';

const REFRESH_MS = 30_000;

const PAGE_TITLES = {
  '/': { title: 'Home', sub: "Today's result and what is open right now" },
  '/report': {
    title: 'Report',
    sub: 'Gross P&L, what it cost, and what is actually left',
  },
  '/closed-trades': {
    title: 'Closed Trades',
    // The tab-bar word. "Closed Trades" beside the mode switch and the
    // trading chip truncates on a 360px phone.
    short: 'Trades',
    sub: 'Full history — option premium and index level side by side',
  },
  '/webhook-logs': { title: 'Signals', sub: 'Every alert from TradingView and what the bot did with it' },
  '/settings': { title: 'Settings', sub: 'Trading controls, entry rules and the automatic exits' },
};

/**
 * Shell shared by every route: navigation, topbar and the polled dashboard
 * data that the pages read via useOutletContext.
 *
 * `config` is polled here rather than inside the header control it used to
 * back. Two screens now depend on it — the read-only status in the topbar and
 * the actual switches on Settings — and polling it in each would mean two
 * requests racing to describe the same kill switch, with no guarantee the
 * header and the page agreed on which way it was set.
 *
 * Closed Trades ignores this context and fetches its own paginated data; so
 * does Report, which is a whole-history aggregate rather than a live view.
 */
export default function DashboardLayout() {
  const { logout } = useAuth();
  const location = useLocation();
  const { mode, setMode, isLive } = useTradingMode();

  const [summary, setSummary] = useState(null);
  const [days, setDays] = useState(null);
  const [running, setRunning] = useState(null);
  const [positions, setPositions] = useState(null);
  const [webhookLogs, setWebhookLogs] = useState(null);
  // The settings, tagged with the book they were read for (see `config`).
  const [configRead, setConfigRead] = useState({ mode: null, value: null, error: '' });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  // Bumped by the header's refresh only — never by the 30s timer. Pages with
  // their own fetch (Closed Trades, Report) reload on it, so "refresh" means
  // the whole screen, not just the parts this layout happens to poll.
  const [reloadKey, setReloadKey] = useState(0);

  // The book on screen right now, for every reply below to check against. A
  // reply for a book the screen has since left is dropped: on a slow phone,
  // paper's figures could otherwise land on the live screen after the switch
  // (or the other way round) and stop its spinner early.
  const modeRef = useRef(mode);
  useLayoutEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // A switch of book starts the screen from nothing. Done during render, not
  // in an effect, so the first frame after the switch is already the spinner —
  // never the old book's figures under the new book's colours.
  const [shownMode, setShownMode] = useState(mode);
  if (shownMode !== mode) {
    setShownMode(mode);
    setLoading(true);
    setError('');
    setSummary(null);
    setDays(null);
    setRunning(null);
    setPositions(null);
    setWebhookLogs(null);
  }

  // Settings for the book on screen only. Until that book's own settings have
  // arrived the pages get null — never the other book's caps and switches,
  // which the Settings form would otherwise start from (and could save).
  const config = configRead.mode === mode ? configRead.value : null;
  const configError = configRead.mode === mode ? configRead.error : '';

  const loadAll = useCallback(async () => {
    try {
      const [summaryRes, dailyRes, runningRes, positionsRes, webhookLogsRes] = await Promise.all([
        fetchPnlSummary(mode),
        fetchPnlDaily(mode),
        fetchRunningTrades(mode),
        fetchPositions(mode),
        fetchWebhookLogs({ limit: 30, mode }),
      ]);
      if (modeRef.current !== mode) return;
      setSummary(summaryRes);
      setDays(dailyRes.days);
      setRunning(runningRes.trades);
      setPositions(positionsRes.positions);
      setWebhookLogs(webhookLogsRes.logs);
      setLastUpdated(new Date());
      setError('');
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      if (modeRef.current !== mode) return;
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      if (modeRef.current === mode) setLoading(false);
    }
  }, [logout, mode]);

  /**
   * Deliberately NOT part of the Promise.all above. /api/config answers 503
   * when app_config cannot be read, and folding that into the main load would
   * blank every number on the page over a setting nobody was looking at. A
   * failed config read degrades to "unknown" — the topbar chip says so — while
   * the trade data carries on.
   */
  // Bumped by every applyConfig. A poll that was already in flight when a
  // change was saved read the database BEFORE the change, so its reply is
  // dropped — otherwise a switch just turned off would flip back on screen
  // until the next poll.
  const applyGen = useRef(0);

  const loadConfig = useCallback(async () => {
    const gen = applyGen.current;
    try {
      const value = await fetchConfig(mode);
      if (modeRef.current === mode && applyGen.current === gen) setConfigRead({ mode, value, error: '' });
    } catch (err) {
      if (err.status === 401) logout();
      else if (modeRef.current === mode) {
        // Keep the last values read for this book: one failed poll must not
        // tear down a Settings page (or a confirm sheet mid-save). The error
        // is still reported, and the header dot goes grey on it.
        const error = err.message || 'Could not read the settings';
        setConfigRead((prev) => (prev.mode === mode ? { ...prev, error } : { mode, value: null, error }));
      }
    }
  }, [logout, mode]);

  // Settings passes back the server's reply to a change — the config as it now
  // is, read back from the database — so the page shows the result at once
  // instead of after a full refresh.
  const applyConfig = useCallback((value) => {
    const forMode = value?.mode ?? modeRef.current;
    if (forMode !== modeRef.current) return;
    applyGen.current += 1;
    setConfigRead({ mode: forMode, value, error: '' });
  }, []);

  const refresh = useCallback(async () => {
    await Promise.all([loadAll(), loadConfig()]);
  }, [loadAll, loadConfig]);

  const refreshNow = useCallback(async () => {
    setReloadKey((k) => k + 1);
    await refresh();
  }, [refresh]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // Tapping a bottom-bar tab must land at the top of the new page. Without
  // this the browser keeps the scroll offset across routes, so switching from
  // halfway down a 20-row Closed Trades list to Overview drops you into the
  // middle of the page — on a phone, where the tab bar makes those switches
  // constant, it reads as the app having failed to navigate at all.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const { title, short, sub } = PAGE_TITLES[location.pathname] || PAGE_TITLES['/'];

  return (
    <div className={cn('flex min-h-dvh', isLive && 'bg-loss-soft/40')}>
      {/* A standing band down the side of every live screen. The mode chip in
          the header says which environment this is; this is what makes it
          unmissable when you are not looking at the header. */}
      {isLive && (
        <div
          aria-hidden="true"
          className="bg-loss pointer-events-none fixed inset-y-0 left-0 z-40 w-1"
        />
      )}

      {/* md and up */}
      <Sidebar isLive={isLive} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={title}
          shortTitle={short}
          description={sub}
          lastUpdated={lastUpdated}
          onRefresh={refreshNow}
          offline={Boolean(error)}
          // Grey ("unknown") while the latest settings read failed, even with
          // older values still on screen: a false "ON" would hide an outage.
          tradingEnabled={config && !configError ? config.trading_enabled : null}
          entriesEnabled={config && !configError ? config.entries_enabled : null}
          mode={mode}
          onModeChange={setMode}
          // The live block is the same whichever book was asked, so the other
          // book's reply can answer this during a switch.
          liveAvailable={Boolean(configRead.value?.live?.enabled)}
          onLogout={logout}
        />

        {/* pb-nav is the fixed tab bar's height plus the home-indicator inset:
            without it the last card on every page ends up underneath the bar
            with no way to scroll it clear. */}
        <main className="pb-nav mx-auto w-full max-w-[80rem] flex-1 px-4 py-5 sm:px-6 sm:py-6 md:pb-6">
          {error && <ErrorBanner>{error}</ErrorBanner>}

          {loading ? (
            <LoadingState>Loading dashboard…</LoadingState>
          ) : (
            <Outlet
              context={{
                summary,
                days,
                running,
                positions,
                webhookLogs,
                config,
                configError,
                applyConfig,
                refresh,
                reloadKey,
                mode,
                isLive,
                offline: Boolean(error),
                lastUpdated,
              }}
            />
          )}

          {/* On desktop this standing caveat lives in the sidebar footer,
              visible on every page. The sidebar is not rendered on a phone, so
              without this it would appear on Overview and nowhere else —
              leaving the other screens showing rupee figures with nothing on
              screen saying they are marks against a sandbox that never fills
              an order. */}
          <p className="text-faint mt-6 flex items-start gap-2 text-[0.6875rem] leading-relaxed md:hidden">
            <LogoMark className="size-4 shrink-0" />
            {isLive ? (
              <span>
                <span className="text-loss font-semibold">Live mode.</span> Real orders, real money.
              </span>
            ) : (
              <span>
                <span className="text-muted font-semibold">Paper mode.</span> Practice orders — no real
                money. Profit and loss use real option prices.
              </span>
            )}
          </p>
        </main>
      </div>

      {/* below md */}
      <MobileNav />
    </div>
  );
}
