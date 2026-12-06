import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import {
  Button,
  NotificationList,
  formatNumber,
  interpolate,
  useLocale,
  useNotificationFeed,
  usePushStatus,
  useUnreadCount,
  type AppNotification,
} from '@servexa/shared';
import '../notifications.css';

/**
 * The topbar bell. Opens a panel with the latest notifications; choosing
 * one marks it read and goes to the visit, contract or import.
 */
export function NotificationsMenu() {
  const { locale, t } = useLocale();
  const navigate = useNavigate();
  const count = useUnreadCount();
  const { muted } = usePushStatus();
  const [open, setOpen] = useState<boolean>(false);
  const feed = useNotificationFeed(open);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && event.target instanceof Node && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  // The portal's own bell, built on Button; the phone app keeps the shared one
  const bellLabel = muted
    ? count > 0
      ? interpolate(t.notifications.bellOffUnread, { n: count })
      : t.notifications.bellOff
    : count > 0
      ? interpolate(t.notifications.bellUnread, { n: count })
      : t.notifications.bell;

  const handleNavigate = (notification: AppNotification) => {
    setOpen(false);
    navigate(notification.url && notification.url !== 'notifications' ? `/${notification.url}` : '/notifications');
  };

  return (
    <div ref={containerRef} className="portal-notif">
      <span className="portal-bell">
        <Button
          variant="ghost"
          iconOnly
          icon={
            muted ? (
              <BellOff size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
            )
          }
          aria-label={bellLabel}
          title={bellLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((previous) => !previous)}
        />
        {count > 0 ? (
          <span className="portal-bell__badge" aria-hidden="true">
            {count > 99 ? '99+' : formatNumber(count, locale)}
          </span>
        ) : null}
      </span>
      {open ? (
        <div className="portal-notif__panel" role="dialog" aria-label={t.notifications.title}>
          <div className="portal-notif__head">
            <h2 className="portal-notif__title">{t.notifications.title}</h2>
            {count > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                icon={<CheckCheck size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => void feed.markAllRead().catch(feed.reload)}
              >
                {t.notifications.markAllRead}
              </Button>
            ) : null}
          </div>
          <div className="portal-notif__body">
            <NotificationList feed={feed} onNavigate={handleNavigate} />
          </div>
          <div className="portal-notif__footer">
            <Button
              variant="ghost"
              fullWidth
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
            >
              {t.notifications.viewAll}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
