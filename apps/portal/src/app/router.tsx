import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  SplashScreen,
  useAuthContext,
  useLocale,
  useRole,
  type StaffAbility,
} from '@servexa/shared';
import { PortalLogin } from '../modules/auth/PortalLogin';
import { ContractDetail, ContractsList } from '../modules/contracts';
import { CustomerDetail, CustomersList } from '../modules/customers';
import { PortalDashboard } from '../modules/dashboard';
import { ImportDetail, ImportWizard, ImportsHistory, IMPORT_ABILITIES } from '../modules/imports';
import { SettingsScreen } from '../modules/settings';
import { DeviceDetail, DevicesList } from '../modules/devices';
import { TeamRedirect, TeamScreen } from '../modules/team';
import { WarrantiesWorklist } from '../modules/warranties';
import { NotificationsScreen } from '../modules/notifications';
import {
  BulkSchedule,
  ServiceRequestDetail,
  ServiceRequestsList,
  VisitBoard,
  VisitCalendar,
  VisitDetail,
  VisitsList,
} from '../modules/visits';
import { AccessDenied } from './AccessDenied';
import { guardOutcome } from './guardDecision';
import { PortalChangePassword, PortalProfile } from './PortalProfile';
import { SessionUnverified } from './SessionUnverified';
import { PortalShell } from './PortalShell';
import { firstPermittedPath } from './sections';

export function PortalProtectedRoute({
  children,
  ability,
  redirectWhenDenied = false,
}: {
  children: ReactNode;
  /** One ability, or several that are all required. */
  ability?: StaffAbility | readonly StaffAbility[];
  /** For the landing route: send the user to a section they can see. */
  redirectWhenDenied?: boolean;
}) {
  const { user, loading, logout, sessionCheckFailed } = useAuthContext();
  const { t } = useLocale();
  const { canAccessPortal, can } = useRole();
  const location = useLocation();

  useEffect(() => {
    if (!loading && user && !canAccessPortal) {
      void logout();
    }
  }, [loading, user, canAccessPortal, logout]);

  const required: readonly StaffAbility[] =
    ability === undefined ? [] : typeof ability === 'string' ? [ability] : ability;

  const outcome = guardOutcome({
    loading,
    signedIn: user !== null,
    sessionCheckFailed,
    canAccessPortal,
    hasRequiredAbilities: required.every((item) => can(item)),
    redirectWhenDenied,
  });

  switch (outcome) {
    case 'splash':
      return <SplashScreen label={t.dashboard.loading} />;
    case 'session_unverified':
      return <SessionUnverified />;
    case 'login':
      return (
        <Navigate
          to="/login"
          replace
          state={{ from: `${location.pathname}${location.search}` }}
        />
      );
    case 'portal_denied':
      // The account itself is not a portal account (an engineer): that one signs out
      return <Navigate to="/login" replace state={{ portalDenied: true }} />;
    case 'redirect_home': {
      const home = firstPermittedPath(can);
      return home === location.pathname ? (
        <PortalShell>
          <AccessDenied />
        </PortalShell>
      ) : (
        <Navigate to={home} replace />
      );
    }
    case 'access_denied':
      return (
        <PortalShell>
          <AccessDenied />
        </PortalShell>
      );
    case 'allow':
      return <PortalShell>{children}</PortalShell>;
  }
}

export function PortalRouter() {
  const { loading } = useAuthContext();
  const { t } = useLocale();

  if (loading) {
    return <SplashScreen label={t.dashboard.loading} />;
  }

  return (
    <Routes>
      <Route path="/login" element={<PortalLogin />} />
      <Route
        path="/"
        element={
          <PortalProtectedRoute ability="view_reports" redirectWhenDenied>
            <PortalDashboard />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/customers"
        element={
          <PortalProtectedRoute ability="view_customers">
            <CustomersList />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/customers/:id"
        element={
          <PortalProtectedRoute ability="view_customers">
            <CustomerDetail />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/contracts"
        element={
          <PortalProtectedRoute ability="view_contracts">
            <ContractsList />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/contracts/:id"
        element={
          <PortalProtectedRoute ability="view_contracts">
            <ContractDetail />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/devices"
        element={
          <PortalProtectedRoute ability="view_devices">
            <DevicesList />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/devices/:id"
        element={
          <PortalProtectedRoute ability="view_devices">
            <DeviceDetail />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/visits"
        element={
          <PortalProtectedRoute ability="view_all_visits">
            <VisitsList />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/visits/board"
        element={
          <PortalProtectedRoute ability="view_all_visits">
            <VisitBoard />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/visits/calendar"
        element={
          <PortalProtectedRoute ability="view_all_visits">
            <VisitCalendar />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/visits/schedule"
        element={
          <PortalProtectedRoute ability="schedule_visits">
            <BulkSchedule />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/visits/requests"
        element={
          <PortalProtectedRoute ability="view_all_visits">
            <ServiceRequestsList />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/visits/requests/:id"
        element={
          <PortalProtectedRoute ability="view_all_visits">
            <ServiceRequestDetail />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/visits/:id"
        element={
          <PortalProtectedRoute ability="view_all_visits">
            <VisitDetail />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/warranties"
        element={
          <PortalProtectedRoute ability={['view_reports', 'view_devices']}>
            <WarrantiesWorklist />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/settings/team"
        element={
          <PortalProtectedRoute ability="manage_users">
            <TeamScreen />
          </PortalProtectedRoute>
        }
      />
      {/* Old addresses, already shared and bookmarked: to the right tab */}
      <Route path="/users" element={<TeamRedirect tab="users" />} />
      <Route path="/settings/users" element={<TeamRedirect tab="users" />} />
      <Route path="/settings/roles" element={<TeamRedirect tab="roles" />} />
      <Route
        path="/imports"
        element={
          <PortalProtectedRoute ability={IMPORT_ABILITIES}>
            <ImportsHistory />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/imports/new"
        element={
          <PortalProtectedRoute ability={IMPORT_ABILITIES}>
            <ImportWizard />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/imports/:id"
        element={
          <PortalProtectedRoute ability={IMPORT_ABILITIES}>
            <ImportDetail />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <PortalProtectedRoute ability="manage_settings">
            <SettingsScreen />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <PortalProtectedRoute>
            <NotificationsScreen />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <PortalProtectedRoute>
            <PortalProfile />
          </PortalProtectedRoute>
        }
      />
      <Route
        path="/profile/password"
        element={
          <PortalProtectedRoute>
            <PortalChangePassword />
          </PortalProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
