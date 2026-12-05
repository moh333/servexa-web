import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  Button,
  Card,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { useForegroundPush, useLocale } from '@servexa/shared';
import { formatNumber, interpolate } from '@servexa/shared';
import { WarrantyGroup } from '../components/WarrantyGroup';
import { WarrantyRow } from '../components/WarrantyRow';
import { WarrantySummaryBar } from '../components/WarrantySummaryBar';
import { useWarranties } from '../hooks/useWarranties';
import { useWarrantySummary } from '../hooks/useWarrantySummary';
import type { WarrantyContractFilter, WarrantyDevice, WarrantySegment } from '../types';
import { urgencyGroup } from '../lib/alertWindow';
import '../warranties.css';
import { AppHeader } from '../../../app/AppHeader';

const SKELETON_KEYS = ['wsk-1', 'wsk-2', 'wsk-3', 'wsk-4'] as const;

/**
 * ?contract=12&devices=3,8: the devices a warranty notification was about.
 * Anything malformed is ignored and the usual list shows.
 */
function parseContractFilter(contract: string | null, devices: string | null): WarrantyContractFilter | null {
  const contractId = Number(contract);
  if (!Number.isInteger(contractId) || contractId < 1) {
    return null;
  }
  const deviceIds = (devices ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
  return { contractId, deviceIds };
}

export function WarrantiesList() {
  const { locale, t } = useLocale();
  const navigate = useNavigate();

  // The expiring segment is selected on entry
  const [segment, setSegment] = useState<WarrantySegment>('expiring');
  const [searchParams, setSearchParams] = useSearchParams();
  const contractParam = searchParams.get('contract');
  const devicesParam = searchParams.get('devices');
  const filter = useMemo(() => parseContractFilter(contractParam, devicesParam), [contractParam, devicesParam]);

  const summaryQuery = useWarrantySummary();
  const listQuery = useWarranties(segment, filter);
  useForegroundPush((push) => {
    if (push.type === 'contract_expiring_engineer') {
      summaryQuery.refresh();
      listQuery.refresh();
    }
  });

  const clearFilter = () => {
    setSearchParams({}, { replace: true });
  };

  const handleSelectSegment = (next: WarrantySegment) => {
    setSegment(next);
    if (filter) {
      clearFilter();
    }
  };

  const filterReference =
    filter === null
      ? null
      : (listQuery.devices.find((device) => device.active_contract?.id === filter.contractId)?.active_contract
          ?.reference ?? null);

  // Stable, so the memoised rows do not re-render when the list grows
  const handleSelectDevice = useCallback((device: WarrantyDevice) => navigate(`/devices/${device.id}`), [navigate]);

  const handleRetry = () => {
    summaryQuery.refresh();
    listQuery.refresh();
  };

  // Group by urgency within expiring and expired views; active view is a flat list sorted by date
  const expiredGroup = listQuery.devices.filter((d) => {
    const days = d.warranty_days_remaining;
    if (days !== null && days !== undefined) {
      return days < 0;
    }
    return segment === 'expired' && !d.active_contract && Boolean(d.warranty_ends_at);
  });
  // The tenant's alert window, as the server uses it for the expiring segment
  const alertDays = listQuery.alertDays;
  const withinWeekGroup = listQuery.devices.filter(
    (d) => urgencyGroup(d.warranty_days_remaining ?? 0, alertDays) === 'within_week',
  );
  const withinMonthGroup = listQuery.devices.filter(
    (d) => urgencyGroup(d.warranty_days_remaining ?? 0, alertDays) === 'within_window',
  );

  const formattedWindowDays = formatNumber(alertDays, locale);

  const emptyTitle = filter
    ? t.warranties.contractFilter.emptyTitle
    : segment === 'expiring'
      ? t.warranties.empty.expiringTitle
      : segment === 'expired'
        ? t.warranties.empty.expiredTitle
        : t.warranties.empty.activeTitle;

  const emptyDescription = filter
    ? t.warranties.contractFilter.emptyDescription
    : segment === 'expiring'
      ? interpolate(t.warranties.empty.expiringDescription, {
          n: formattedWindowDays,
        })
      : segment === 'expired'
        ? t.warranties.empty.expiredDescription
        : t.warranties.empty.activeDescription;

  // Loaded, and nothing in any segment: one honest sentence, not four zeros
  const summary = summaryQuery.summary;
  const noDevices =
    !filter &&
    summary !== null &&
    summary.expired + summary.expiring_30 + summary.active + (summary.without_contract ?? 0) === 0;

  const withinMonthGroupTitle = interpolate(t.warranties.groups.withinMonth, {
    n: formattedWindowDays,
  });

  return (
    <div className="warranties-screen">
      <AppHeader title={t.warranties.title} />

      <main className="warranties-body">
        {noDevices ? (
          <Card className="warranties-empty">
            <span className="warranties-empty__icon" aria-hidden="true">
              <ShieldAlert size={24} strokeWidth={1.75} />
            </span>
            <h2 className="warranties-empty__title">{t.warranties.noDevices.title}</h2>
            <p className="warranties-empty__description">{t.warranties.noDevices.description}</p>
          </Card>
        ) : null}

        {noDevices ? null : (
        <WarrantySummaryBar
          selected={filter ? null : segment}
          summary={summaryQuery.summary}
          alertDays={alertDays}
          onSelect={handleSelectSegment}
        />
        )}

        {filter ? (
          <div className="warranties-filter" role="status">
            <div className="warranties-filter__text">
              <p className="warranties-filter__title">{t.warranties.contractFilter.title}</p>
              {filterReference ? (
                <p className="warranties-filter__description">
                  {interpolate(t.warranties.contractFilter.contract, { reference: filterReference })}
                </p>
              ) : null}
            </div>
            <Button variant="ghost" onClick={clearFilter} icon={<X size={16} strokeWidth={1.75} />}>
              {t.warranties.contractFilter.clear}
            </Button>
          </div>
        ) : null}

        {noDevices ? null : listQuery.loading ? (
          <div
            className="warranty-group__list"
            aria-busy="true"
            aria-label={t.dashboard.loading}
          >
            {SKELETON_KEYS.map((key) => (
              <div key={key} className="warranty-skeleton">
                <div className="warranty-skeleton__info">
                  <div className="warranty-skeleton__line warranty-skeleton__title" />
                  <div className="warranty-skeleton__line warranty-skeleton__sub" />
                </div>
                <div className="warranty-skeleton__line warranty-skeleton__figure" />
              </div>
            ))}
          </div>
        ) : listQuery.error ? (
          <Card className="warranties-empty" role="alert">
            <span
              className="warranties-empty__icon warranties-empty__icon--danger"
              aria-hidden="true"
            >
              <AlertTriangle size={24} strokeWidth={1.75} />
            </span>
            <p className="warranties-empty__title">{listQuery.error}</p>
            <Button
              variant="secondary"
              onClick={handleRetry}
              icon={<RefreshCw size={16} strokeWidth={1.75} />}
            >
              {t.dashboard.retry}
            </Button>
          </Card>
        ) : listQuery.devices.length === 0 ? (
          <Card className="warranties-empty">
            <span className="warranties-empty__icon" aria-hidden="true">
              <ShieldAlert size={24} strokeWidth={1.75} />
            </span>
            <h2 className="warranties-empty__title">{emptyTitle}</h2>
            <p className="warranties-empty__description">
              {emptyDescription}
            </p>
          </Card>
        ) : (
          <>
            {segment === 'active' || filter ? (
              <div className="warranty-group__list">
                {listQuery.devices.map((device) => (
                  <WarrantyRow
                    key={device.id}
                    device={device}
                    onSelect={handleSelectDevice}
                  />
                ))}
              </div>
            ) : (
              <>
                <WarrantyGroup
                  title={t.warranties.groups.expired}
                  tone="danger"
                  devices={expiredGroup}
                  onSelectDevice={handleSelectDevice}
                />
                <WarrantyGroup
                  title={t.warranties.groups.withinWeek}
                  tone="warning"
                  devices={withinWeekGroup}
                  onSelectDevice={handleSelectDevice}
                />
                <WarrantyGroup
                  title={withinMonthGroupTitle}
                  tone="neutral"
                  devices={withinMonthGroup}
                  onSelectDevice={handleSelectDevice}
                />
              </>
            )}

            {listQuery.hasMore ? (
              <Button
                variant="secondary"
                fullWidth
                loading={listQuery.loadingMore}
                onClick={listQuery.loadMore}
              >
                {listQuery.loadingMore
                  ? t.warranties.loadingMore
                  : t.warranties.loadMore}
              </Button>
            ) : null}
          </>
        )}
      </main>

      <AppNav active="warranties" />
    </div>
  );
}
