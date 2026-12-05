import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Login, useAuth } from '../modules/auth';
import { ContractDetail } from '../modules/contracts';
import { DeviceDetail, DevicesList } from '../modules/devices';
import {
  About,
  ChangePassword,
  More,
  Privacy,
  Profile,
  Settings,
} from '../modules/more';
import { MyVisits, ScheduleVisit, Today, UnscheduledVisits, VisitScreen } from '../modules/visits';
import { NotificationSettings, Notifications } from '../modules/notifications';
import { WarrantiesList } from '../modules/warranties';
import { SplashScreen } from '@servexa/shared';
import { useLocale } from '@servexa/shared';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useLocale();
  const location = useLocation();

  if (loading) {
    return <SplashScreen label={t.dashboard.loading} />;
  }

  if (!user) {
    const intendedDestination = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: intendedDestination }}
      />
    );
  }

  return <>{children}</>;
}

const protectedRoutes: ReadonlyArray<{ path: string; element: ReactNode }> = [
  // Home is today's visits
  { path: '/', element: <Today /> },
  // The month's work without dates: from home, and from the notification that assigned it
  { path: '/visits/unscheduled', element: <UnscheduledVisits /> },
  { path: '/visits/:id', element: <VisitScreen /> },
  { path: '/devices', element: <DevicesList /> },
  { path: '/devices/:id', element: <DeviceDetail /> },
  // Exists only for users who hold schedule_visits; others are sent back
  { path: '/devices/:id/schedule', element: <ScheduleVisit /> },
  // Reached from a device or a visit, not from the navigation
  { path: '/contracts/:id', element: <ContractDetail /> },
  { path: '/warranties', element: <WarrantiesList /> },
  { path: '/notifications', element: <Notifications /> },
  { path: '/more', element: <More /> },
  { path: '/more/notifications', element: <NotificationSettings /> },
  { path: '/more/visits', element: <MyVisits /> },
  { path: '/more/profile', element: <Profile /> },
  { path: '/more/password', element: <ChangePassword /> },
  { path: '/more/settings', element: <Settings /> },
  { path: '/more/about', element: <About /> },
  { path: '/more/privacy', element: <Privacy /> },
];

export function AppRouter() {
  const { loading } = useAuth();
  const { t } = useLocale();

  if (loading) {
    return <SplashScreen label={t.dashboard.loading} />;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {protectedRoutes.map(({ path, element }) => (
        <Route key={path} path={path} element={<ProtectedRoute>{element}</ProtectedRoute>} />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
