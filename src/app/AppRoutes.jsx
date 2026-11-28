import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Login from '@/pages/Login';
import Overview from '@/pages/Overview';
import ClosedTrades from '@/pages/ClosedTrades';
import WebhookLogsPage from '@/pages/WebhookLogsPage';
import Settings from '@/pages/Settings';
import { LoadingState } from '@/components/ui/Feedback';
import { RouteErrorBoundary } from '@/components/ui/RouteErrorBoundary';

// Report is the only screen that draws a chart, and the chart library is most
// of the app's JavaScript. Loading it on the first visit to Report means
// opening the app — on a phone, every morning — waits for far less.
const Report = lazy(() => import('@/pages/Report'));

/**
 * Auth is a single gate at the layout level rather than a guard per page: if
 * the password is not held, no dashboard route may even mount, so no page can
 * fire an authenticated request on the way to being redirected.
 */
export default function AppRoutes() {
  const { authed } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={authed ? <Navigate to="/" replace /> : <Login />} />
      <Route element={authed ? <DashboardLayout /> : <Navigate to="/login" replace />}>
        <Route path="/" element={<Overview />} />
        <Route
          path="/report"
          element={
            <RouteErrorBoundary>
              <Suspense fallback={<LoadingState>Loading report…</LoadingState>}>
                <Report />
              </Suspense>
            </RouteErrorBoundary>
          }
        />
        <Route path="/closed-trades" element={<ClosedTrades />} />
        <Route path="/webhook-logs" element={<WebhookLogsPage />} />
        <Route path="/settings" element={<Settings />} />
        {/* Positions folded into Overview — it is live state and belongs
            beside the open position. Kept as a redirect so a bookmarked or
            pasted /positions link still lands somewhere sensible. */}
        <Route path="/positions" element={<HomeRedirect />} />
      </Route>
      <Route path="*" element={<Navigate to={authed ? '/' : '/login'} replace />} />
    </Routes>
  );
}

/** Keeps the query string, so a /positions?mode=live link still lands on live. */
function HomeRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/', search }} replace />;
}
