import { AlertTriangle, Bell, BellOff, CalendarClock, ClipboardCheck, FileSpreadsheet, FileWarning, ShieldAlert, Trash2 } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { formatDateTime, formatNumber } from '../lib/format';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import type { AppNotification, NotificationType } from './api';
import type { NotificationFeed } from './hooks';
import './notifications.css';

const ICONS: Record<NotificationType, typeof Bell> = {
  visit_assigned: ClipboardCheck,
  visit_reminder: CalendarClock,
  visit_overdue: AlertTriangle,
  contract_expiring: FileWarning,
  contract_expiring_engineer: ShieldAlert,
  import_completed: FileSpreadsheet,
};

export interface NotificationListProps {
  feed: NotificationFeed;
  /** Called after the notification is marked read, with where it points. */
  onNavigate: (notification: AppNotification) => void;
}

/**
 * The notification list, shared by the app's screen and the portal's panel.
 * Tapping marks read and navigates; unread items stand out.
 */
export function NotificationList({ feed, onNavigate }: NotificationListProps) {
  const { t, locale } = useLocale();

  if (feed.loading) {
    return (
      <div className="notif-state">
        <Spinner />
      </div>
    );
  }

  if (feed.error && feed.items.length === 0) {
    return (
      <div className="notif-state">
        <p>{t.notifications.loadError}</p>
        <Button variant="secondary" onClick={feed.reload}>
          {t.notifications.retry}
        </Button>
      </div>
    );
  }

  if (feed.items.length === 0) {
    return (
      <div className="notif-state">
        <Bell size={28} strokeWidth={1.5} aria-hidden="true" />
        <p className="notif-state__title">{t.notifications.empty}</p>
        <p className="notif-state__hint">{t.notifications.emptyHint}</p>
      </div>
    );
  }

  return (
    <div className="notif-list">
      <ul className="notif-list__items">
        {feed.items.map((notification) => {
          const Icon = ICONS[notification.type] ?? Bell;
          const unread = !notification.read_at;
          return (
            <li key={notification.id} className={`notif-item ${unread ? 'notif-item--unread' : ''}`.trim()}>
              <button
                type="button"
                className="notif-item__main"
                onClick={() => {
                  feed.open(notification);
                  onNavigate(notification);
                }}
              >
                <span className={`notif-item__icon notif-item__icon--${notification.type}`} aria-hidden="true">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <span className="notif-item__text">
                  <span className="notif-item__title">
                    {unread ? <span className="notif-item__dot" aria-label={t.notifications.unread} /> : null}
                    {notification.title}
                  </span>
                  <span className="notif-item__body">{notification.body}</span>
                  <span className="notif-item__time">{formatDateTime(notification.created_at, locale)}</span>
                </span>
              </button>
              <button
                type="button"
                className="notif-item__delete"
                aria-label={t.notifications.delete}
                onClick={() => void feed.remove(notification.id).catch(feed.reload)}
              >
                <Trash2 size={16} strokeWidth={1.75} />
              </button>
            </li>
          );
        })}
      </ul>
      {feed.hasMore ? (
        <div className="notif-list__more">
          <Button variant="ghost" loading={feed.loadingMore} onClick={feed.loadMore}>
            {t.notifications.loadMore}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export interface NotificationBellProps {
  count: number;
  onClick: () => void;
  expanded?: boolean;
  /** Notifications do not (all) reach this device: the bell shows a slash, on every screen. */
  muted?: boolean;
}

/** The bell with its unread badge, slashed while notifications are off here. */
export function NotificationBell({ count, onClick, expanded, muted = false }: NotificationBellProps) {
  const { t, locale } = useLocale();
  const label = muted
    ? (count > 0 ? t.notifications.bellOffUnread.replace('{n}', String(count)) : t.notifications.bellOff)
    : (count > 0 ? t.notifications.bellUnread.replace('{n}', String(count)) : t.notifications.bell);
  const Icon = muted ? BellOff : Bell;
  const badge = count > 99 ? '99+' : formatNumber(count, locale);

  return (
    <button
      type="button"
      className={`notif-bell${muted ? ' notif-bell--muted' : ''}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-expanded={expanded}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      {count > 0 ? <span className="notif-bell__badge" aria-hidden="true">{badge}</span> : null}
    </button>
  );
}
