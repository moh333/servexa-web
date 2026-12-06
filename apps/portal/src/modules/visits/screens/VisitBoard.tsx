import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  Button,
  Card,
  EngineerBadge,
  Input,
  PageHeader,
  Spinner,
  formatNumber,
  formatTime,
  interpolate,
  toLocalDateKey,
  useLocale,
  SerialNumber,
} from '@servexa/shared';
import { VisitStateChip } from '../components/VisitStateChip';
import { VisitsNav } from '../components/VisitsNav';
import { useVisitBoard } from '../hooks/useVisitBoard';
import { shiftDateKey } from '../utils';
import '../visits.css';

/**
 * One column per engineer for a single day. Refreshed on demand only: the
 * board does not poll.
 */
export function VisitBoard() {
  const { locale, dir, t } = useLocale();
  const tb = t.portal.visits.board;
  const [today] = useState<string>(() => toLocalDateKey(new Date()));
  const [searchParams, setSearchParams] = useSearchParams();
  // ?engineer=ID narrows the board to one column (linked from the dashboard)
  const engineerParam = Number(searchParams.get('engineer') ?? '');
  const engineerFilter =
    Number.isInteger(engineerParam) && engineerParam > 0 ? engineerParam : null;
  const [date, setDate] = useState<string>(() => {
    const param = searchParams.get('date');
    return param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : today;
  });
  const { columns: allColumns, loading, error, loadedAt, refresh } = useVisitBoard(date);
  const columns =
    engineerFilter === null
      ? allColumns
      : allColumns.filter((column) => column.engineer.id === engineerFilter);
  const filteredEngineer =
    engineerFilter === null
      ? null
      : (allColumns.find((column) => column.engineer.id === engineerFilter)?.engineer ?? null);
  const clearEngineerFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('engineer');
    setSearchParams(next, { replace: true });
  };

  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="portal-visits-screen">
      <PageHeader title={tb.title} subtitle={tb.subtitle} />
      <VisitsNav />

      <section className="portal-visits-daybar" aria-label={tb.date}>
        <div className="portal-visits-daybar__nav">
          <Button
            variant="secondary"
            size="md"
            iconOnly
            icon={<PrevIcon size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => setDate((d) => shiftDateKey(d, -1))}
            aria-label={tb.previousDay}
          />
          <div className="portal-visits-daybar__date">
            <Input
              type="date"
              dir="ltr"
              aria-label={tb.date}
              value={date}
              onChange={(e) => {
                if (e.target.value) {
                  setDate(e.target.value);
                }
              }}
            />
          </div>
          <Button
            variant="secondary"
            size="md"
            iconOnly
            icon={<NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => setDate((d) => shiftDateKey(d, 1))}
            aria-label={tb.nextDay}
          />
          <Button
            type="button"
            variant="ghost"
            disabled={date === today}
            onClick={() => setDate(today)}
          >
            {tb.today}
          </Button>
        </div>
        {engineerFilter !== null ? (
          <div className="portal-visits-daybar__filter">
            <span className="portal-toggle-chip portal-toggle-chip--active">
              {filteredEngineer
                ? interpolate(tb.filteredTo, { name: filteredEngineer.name })
                : interpolate(tb.filteredTo, { name: `#${engineerFilter}` })}
            </span>
            <Button type="button" variant="ghost" onClick={clearEngineerFilter}>
              {tb.showAll}
            </Button>
          </div>
        ) : null}
        <div className="portal-visits-daybar__refresh">
          {loadedAt ? (
            <span className="portal-muted-text" aria-live="polite">
              {interpolate(tb.lastUpdated, {
                time: formatTime(loadedAt.toISOString(), locale),
              })}
            </span>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            loading={loading}
            icon={<RefreshCw size={16} strokeWidth={1.75} />}
            onClick={refresh}
          >
            {tb.refresh}
          </Button>
        </div>
      </section>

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
      ) : loading && columns.length === 0 ? (
        <div className="portal-detail-loading">
          <Spinner size="md" />
        </div>
      ) : columns.length === 0 ? (
        <Card className="portal-module-empty">
          <span className="portal-module-empty__icon" aria-hidden="true">
            <Users size={24} strokeWidth={1.75} />
          </span>
          <p className="portal-module-empty__title">{tb.noEngineers}</p>
        </Card>
      ) : (
        <div className="portal-visit-board" aria-busy={loading || undefined}>
          {columns.map((column) => (
            <section
              key={column.engineer.id}
              className="portal-visit-board__column"
              aria-label={column.engineer.name}
            >
              <header className="portal-visit-board__head">
                <EngineerBadge
                  engineerId={column.engineer.id}
                  name={column.engineer.name}
                  showName
                />
                <span
                  className="portal-count-badge"
                  title={interpolate(tb.visitsCount, {
                    n: formatNumber(column.visits.length, locale),
                  })}
                >
                  {formatNumber(column.visits.length, locale)}
                </span>
              </header>

              {column.visits.length === 0 ? (
                <p className="portal-visit-board__empty">{tb.noVisits}</p>
              ) : (
                <ol className="portal-visit-board__list">
                  {column.visits.map((visit) => (
                    <li key={visit.id}>
                      <Link
                        to={`/visits/${visit.id}`}
                        className={`portal-visit-card portal-visit-card--${visit.status}`}
                      >
                        <span className="portal-visit-card__time">
                          {formatTime(visit.scheduled_at, locale)}
                        </span>
                        <span className="portal-visit-card__customer">
                          {visit.customer_name ?? t.portal.common.notSpecified}
                        </span>
                        <span className="portal-visit-card__device">
                          {visit.device_name ?? t.portal.common.notSpecified}
                          <SerialNumber value={visit.device_serial_number} className="portal-visit-card__serial" />
                        </span>
                        <VisitStateChip visit={visit} />
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
