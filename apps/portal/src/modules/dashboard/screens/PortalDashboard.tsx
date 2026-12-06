import { AlertTriangle, RefreshCw } from 'lucide-react';
import {
  Button,
  Card,
  PageHeader,
  formatTime,
  interpolate,
  localeTag,
  parseLocalDateKey,
  useForegroundPush,
  useLocale,
} from '@servexa/shared';
import { ActivityBand } from '../components/ActivityBand';
import { AttentionBand } from '../components/AttentionBand';
import { DashboardSkeleton } from '../components/DashboardSkeleton';
import { DayBoard, TodaySummary } from '../components/TodayBand';
import { usePortalDashboard } from '../hooks/usePortalDashboard';
import '../dashboard.css';

/**
 * The manager's morning page. Order is priority: the day's verdict in one
 * line, then what is at risk (the largest band, the only tinted one), then
 * the day's detail by engineer, then how the maintenance is trending.
 */
export function PortalDashboard() {
  const { locale, t } = useLocale();
  const td = t.portal.dashboard;
  const {
    data,
    meta,
    attention,
    board,
    error,
    attentionError,
    boardError,
    loading,
    loadedAt,
    refresh,
  } = usePortalDashboard();
  // Overdue visits and expiring contracts land in the attention list as they are announced
  useForegroundPush((push) => {
    if (push.type === 'visit_overdue' || push.type === 'contract_expiring' || push.type === 'summary') {
      refresh();
    }
  });

  const header = (
    <PageHeader
      title={td.title}
      subtitle={
        meta ? (
          <time dateTime={meta.today}>
            {new Intl.DateTimeFormat(localeTag(locale), {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }).format(parseLocalDateKey(meta.today))}
          </time>
        ) : undefined
      }
      actions={
        <div className="portal-dash-refresh">
          {loadedAt ? (
            <span className="portal-dash-refresh__time" aria-live="polite">
              {interpolate(td.lastUpdated, {
                time: formatTime(loadedAt.toISOString(), locale),
              })}
            </span>
          ) : null}
          <Button
            variant="ghost"
            loading={loading}
            icon={<RefreshCw size={16} strokeWidth={1.75} />}
            onClick={refresh}
          >
            {td.refresh}
          </Button>
        </div>
      }
    />
  );

  if (!data || !meta) {
    return (
      <div className="portal-dash-screen">
        {header}
        {error ? (
          <Card className="portal-module-empty" role="alert">
            <span className="portal-module-empty__icon portal-module-empty__icon--danger">
              <AlertTriangle size={24} strokeWidth={1.75} />
            </span>
            <p className="portal-module-empty__title">{error}</p>
            <Button
              type="button"
              variant="secondary"
              icon={<RefreshCw size={16} strokeWidth={1.75} />}
              onClick={refresh}
            >
              {t.dashboard.retry}
            </Button>
          </Card>
        ) : (
          <DashboardSkeleton />
        )}
      </div>
    );
  }

  return (
    <div className="portal-dash-screen" aria-busy={loading || undefined}>
      {header}
      {error ? (
        <div className="portal-alert portal-alert--error" role="alert">
          <AlertTriangle size={20} strokeWidth={1.75} />
          <p>{error}</p>
        </div>
      ) : null}
      <TodaySummary today={data.today} board={board} now={loadedAt?.getTime() ?? 0} />
      <AttentionBand
        atRisk={data.at_risk}
        attention={attention}
        attentionError={attentionError}
        date={meta.today}
        alertDays={meta.contract_alert_days}
      />
      <DayBoard
        date={meta.today}
        board={board}
        boardError={boardError}
        now={loadedAt?.getTime() ?? 0}
      />
      <ActivityBand activity={data.activity} weeks={data.trend.weeks} />
    </div>
  );
}
