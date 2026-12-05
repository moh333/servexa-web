import { Suspense, useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SplashScreen, useLocale } from '@servexa/shared';
import { useAuth } from '../modules/auth/hooks/useAuth';
import { Login } from '../modules/auth/screens/Login';
import { RouteSkeleton } from './RouteSkeleton';
import { APP_ROUTES, preloadAllRoutes } from './routes';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useLocale();
  const location = useLocation();

  if (loading) {
    return <SplashScreen label={t.dashboard.loading} />;
  }

  if (!user) {
    const intendedDestination = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from: intendedDestination }} />;
  }

  return <>{children}</>;
}

/** Once the first screen is up and the phone is idle, the others' code is fetched too. */
function usePreloadScreens(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(preloadAllRoutes, { timeout: 4000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(preloadAllRoutes, 1500);
    return () => window.clearTimeout(timer);
  }, [enabled]);
}

export function AppRouter() {
  const { user, loading } = useAuth();
  const { t } = useLocale();
  usePreloadScreens(Boolean(user));

  if (loading) {
    return <SplashScreen label={t.dashboard.loading} />;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {APP_ROUTES.map(({ path, Screen, skeleton, title, nav }) => (
        <Route
          key={path}
          path={path}
          element={
            <ProtectedRoute>
              {/* One boundary per screen: a screen still loading shows its own skeleton */}
              <Suspense key={path} fallback={<RouteSkeleton kind={skeleton} title={title(t)} nav={nav} />}>
                <Screen />
              </Suspense>
            </ProtectedRoute>
          }
        />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
