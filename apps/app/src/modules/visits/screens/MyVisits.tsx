import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, History } from 'lucide-react';
import {
  Button,
  Spinner,
  apiError,
  formatDate,
  formatTime,
  toLocalDateKey,
  useLocale,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { listVisits } from '../api/visits.api';
import { VisitStateChip } from '../components/VisitStateChip';
import type { Visit } from '../types';
import '../visits.css';
import { AppHeader } from '../../../app/AppHeader';

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return toLocalDateKey(date);
};

/** My visits (under More): the engineer's past visits, newest first, filtered by date. */
export function MyVisits() {
  const { locale, t } = useLocale();
  const th = t.field.history;

  const [from, setFrom] = useState<string>(() => daysAgo(30));
  const [to, setTo] = useState<string>(() => daysAgo(1));
  const [page, setPage] = useState<number>(1);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [lastPage, setLastPage] = useState<number>(1);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestKey = `${from}|${to}|${page}|${locale}`;
  const loading = settledKey !== requestKey;

  useEffect(() => {
    let active = true;
    // Newest first: the last visit is the one most often looked up
    listVisits({ scheduled_from: from, scheduled_to: to, direction: 'desc', page })
      .then((response) => {
        if (!active) {
          return;
        }
        setVisits((current) => (page === 1 ? response.data : [...current, ...response.data]));
        setLastPage(response.meta.last_page);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(apiError(err, t.errors.visitsLoadFailed).message);
        }
      })
      .finally(() => {
        if (active) {
          setSettledKey(requestKey);
        }
      });
    return () => {
      active = false;
    };
  }, [from, to, page, requestKey, t.errors.visitsLoadFailed]);

  return (
    <div className="field-screen">
      <AppHeader title={th.title} />

      <main className="field-body">
        <p className="field-intro__text">{th.subtitle}</p>

        <div className="field-date-filter">
          <label className="field-input">
            <span className="field-input__label">{th.from}</span>
            <input
              type="date"
              value={from}
              max={to}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="field-input">
            <span className="field-input__label">{th.to}</span>
            <input
              type="date"
              value={to}
              min={from}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>

        {error ? (
          <div className="field-alert field-alert--error" role="alert">
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="field-alert__text">{error}</span>
          </div>
        ) : null}

        {visits.length === 0 && loading ? (
          <div className="field-center">
            <Spinner size="lg" label={t.dashboard.loading} />
          </div>
        ) : visits.length === 0 && !error ? (
          <div className="field-empty">
            <History size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{th.empty}</p>
          </div>
        ) : (
          <ul className="field-list">
            {visits.map((visit) => (
              <li key={visit.id}>
                <Link to={`/visits/${visit.id}`} className="field-row">
                  <span className="field-row__time">
                    {visit.scheduled_at ? (
                      <>
                        {formatDate(visit.scheduled_at, locale)}
                        <br />
                        {formatTime(visit.scheduled_at, locale)}
                      </>
                    ) : (
                      t.field.state.unscheduled
                    )}
                  </span>
                  <span className="field-row__body">
                    <span className="field-row__customer">{visit.customer?.name}</span>
                    <span className="field-row__device">
                      <bdi>{visit.device?.name}</bdi>
                      {visit.device?.serial_number ? <>{' · '}<bdi dir="ltr">{visit.device.serial_number}</bdi></> : null}
                    </span>
                    <span className="field-row__meta">
                      <span>{visit.type_label}</span>
                      <VisitStateChip status={visit.status} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {page < lastPage ? (
          <Button variant="secondary" loading={loading} onClick={() => setPage((value) => value + 1)}>
            {th.loadMore}
          </Button>
        ) : null}
      </main>

      <AppNav active="more" />
    </div>
  );
}
