import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchTrades } from '@/api';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/ui/Feedback';
import { Pagination } from '@/components/ui/Pagination';
import { ClosedTradesTable, ClosedTradesList } from '@/components/tables/RecentTradesTable';
import TradeSheet from '@/components/trades/TradeSheet';

const CLOSED_TRADES_PAGE_SIZE = 20;

/**
 * Its own paginated fetch — independent of the 30s dashboard-wide refresh,
 * since closed-trade history is large and shouldn't be re-fetched on a timer.
 * It does follow the manual refresh in the header (`reloadKey`).
 *
 * Desktop keeps the full table inside a card. The phone drops the card: the
 * day groups are the containers there, and a card around cards only spends
 * 32px of a 360px screen on borders.
 */
export default function ClosedTrades() {
  const { logout } = useAuth();
  const { mode, reloadKey } = useOutletContext();
  const [offset, setOffset] = useState(0);
  // The rows on screen and the page they belong to. A new page shows a
  // spinner until its own rows arrive — the old page's rows under the new
  // page number would be a wrong answer, not a slow one. A manual refresh of
  // the same page keeps its rows and swaps them in place.
  const [shown, setShown] = useState({ key: null, mode: null, trades: null, total: 0 });
  const [failure, setFailure] = useState(null);

  // Kept after close (only `open` flips) so the sheet still has its content
  // while it slides away.
  const [detail, setDetail] = useState({ open: false, trade: null });
  const showTrade = useCallback((trade) => setDetail({ open: true, trade }), []);
  const hideTrade = useCallback(() => setDetail((d) => ({ ...d, open: false })), []);

  // Environment switch resets pagination: page 3 of paper is not page 3 of
  // live, and carrying the offset over lands on an empty page that reads as a
  // failure rather than as "this environment has fewer trades".
  useEffect(() => {
    setOffset(0);
  }, [mode]);

  useEffect(() => {
    let cancelled = false;
    const key = `${mode}:${offset}`;
    fetchTrades({ status: 'CLOSED', limit: CLOSED_TRADES_PAGE_SIZE, offset, mode })
      .then((res) => {
        if (cancelled) return;
        setShown({ key, mode, trades: res.trades, total: res.total });
        setFailure(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) {
          logout();
          return;
        }
        setFailure({ key, message: err.message || 'Failed to load closed trades' });
      });
    return () => {
      cancelled = true;
    };
  }, [offset, logout, mode, reloadKey]);

  const key = `${mode}:${offset}`;
  const current = shown.key === key;
  const failed = failure?.key === key ? failure.message : '';
  const loading = !current && !failed;
  const trades = current ? shown.trades : null;
  // This book's count from its last answer; unknown until the first one.
  const total = shown.mode === mode ? shown.total : null;

  const page = Math.floor(offset / CLOSED_TRADES_PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil((total ?? 0) / CLOSED_TRADES_PAGE_SIZE));

  // A new page starts at its top. Without this, "Next" at the foot of a long
  // phone list loads page 2 and leaves you looking at its last rows.
  function goTo(nextOffset) {
    setOffset(nextOffset);
    window.scrollTo({ top: 0 });
  }

  // Stays up while the next page loads, with both buttons held until it lands.
  const pager = total > 0 && (
    <Pagination
      page={page}
      totalPages={totalPages}
      onPrev={() => goTo(Math.max(0, offset - CLOSED_TRADES_PAGE_SIZE))}
      onNext={() => goTo(offset + CLOSED_TRADES_PAGE_SIZE)}
      disablePrev={loading || offset === 0}
      disableNext={loading || offset + CLOSED_TRADES_PAGE_SIZE >= total}
    />
  );

  const empty = <EmptyState icon={Inbox}>No closed trades yet.</EmptyState>;
  const spinner = <LoadingState>Loading trades…</LoadingState>;

  return (
    <>
      {failed && <ErrorBanner>{failed}</ErrorBanner>}

      {/* ---- md and up: the full table -------------------------------- */}
      <Card className="hidden md:block">
        <CardHeader
          title="Closed trades"
          description="Premium is what the option cost — P&L comes from it. Index is where BANKNIFTY was. Click a trade for charges and net."
          actions={
            total !== null && (
              <span className="text-muted tnum text-xs">{total.toLocaleString('en-IN')} total</span>
            )
          }
        />
        <CardBody>
          {loading
            ? spinner
            : trades && (trades.length === 0 ? empty : <ClosedTradesTable trades={trades} onSelect={showTrade} />)}
          {pager}
        </CardBody>
      </Card>

      {/* ---- Phone: day-grouped rows ---------------------------------- */}
      <div className="md:hidden">
        {loading
          ? spinner
          : trades &&
            (trades.length === 0 ? (
              empty
            ) : (
              <>
                <p className="text-muted tnum mb-4 px-1 text-xs">
                  {total.toLocaleString('en-IN')} trades · tap one for full details
                </p>
                <ClosedTradesList trades={trades} onSelect={showTrade} />
              </>
            ))}
        {pager}
      </div>

      <TradeSheet trade={detail.trade} open={detail.open} onClose={hideTrade} />
    </>
  );
}
