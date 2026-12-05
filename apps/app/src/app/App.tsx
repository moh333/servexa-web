import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import {
  AuthProvider,
  ForegroundNotifications,
  markNotificationRead,
  notifyNotificationsChanged,
  syncPush,
  useAuthContext,
} from '@servexa/shared';
import { outboxOwnerFor, setOutboxOwner, startOutboxSync } from '../offline/outbox';
import { SyncNotices } from '../modules/visits/components/SyncNotices';
import { LocaleProvider, useLocale } from '@servexa/shared';
import { ThemeProvider } from '@servexa/shared';
import { AppRouter } from './router';
import './app.css';

function OfflineBanner() {
  const { t } = useLocale();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Lets the screens make room for the strip while it shows
  useEffect(() => {
    document.body.classList.toggle('app-offline', !isOnline);
  }, [isOnline]);

  if (isOnline) {
    return null;
  }

  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <WifiOff size={18} style={{ flexShrink: 0 }} />
      <span className="app-offline__text">{t.field.offline}</span>
    </div>
  );
}

/** Sends the signed-in engineer's queued work, now and whenever the network returns. */
function OutboxSync() {
  const { user } = useAuthContext();
  const owner = user ? outboxOwnerFor(user.id) : null;

  useEffect(() => {
    startOutboxSync();
  }, []);

  useEffect(() => {
    void setOutboxOwner(owner);
  }, [owner]);

  return user ? <SyncNotices /> : null;
}

/**
 * Keeps this browser's push registration current for the signed-in user,
 * marks a notification read when the app was opened by tapping it, and
 * shows pushes that arrive while it is open.
 */
function PushSync() {
  const { user } = useAuthContext();
  const location = useLocation();
  const navigate = useNavigate();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId !== null) {
      void syncPush();
    }
  }, [userId]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const notificationId = Number(params.get('notification'));
    if (!userId || !notificationId) {
      return;
    }
    params.delete('notification');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
    markNotificationRead(notificationId).then(notifyNotificationsChanged).catch(() => undefined);
  }, [location.pathname, location.search, navigate, userId]);

  // A push while the app is open becomes a toast; tapping it lands here with ?notification=, like a system notification
  return (
    <ForegroundNotifications
      currentPath={`${location.pathname}${location.search}`}
      onNavigate={navigate}
      enabled={userId !== null}
    />
  );
}

function AppShell() {
  const location = useLocation();
  const shellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) {
      return;
    }

    shell.removeAttribute('data-scrolled');

    const handleScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      if (target.tagName !== 'MAIN') {
        return;
      }
      if (target.scrollTop > 0) {
        shell.setAttribute('data-scrolled', 'true');
      } else {
        shell.removeAttribute('data-scrolled');
      }
    };

    shell.addEventListener('scroll', handleScroll, {
      capture: true,
      passive: true,
    });

    return () => {
      shell.removeEventListener('scroll', handleScroll, {
        capture: true,
      });
    };
  }, [location.pathname]);

  return (
    <div ref={shellRef} className="app-shell">
      <OfflineBanner />
      <AppRouter />
      <OutboxSync />
      <PushSync />
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          {/* Remembers the signed-in user so the app opens with no signal */}
          <AuthProvider rememberUserKey="servexa_app_user">
            <AppShell />
          </AuthProvider>
        </BrowserRouter>
      </LocaleProvider>
    </ThemeProvider>
  );
}

export default App;
