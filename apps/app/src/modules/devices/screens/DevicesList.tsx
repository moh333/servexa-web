import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  Button,
  Card,
  VirtualList,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { useLocale } from '@servexa/shared';
import { useDebounce } from '@servexa/shared';
import { DeviceCard } from '../components/DeviceCard';
import { DeviceFilters } from '../components/DeviceFilters';
import { EmptyState } from '../components/EmptyState';
import { useDevices } from '../hooks/useDevices';
import type { Device, DeviceCategory, DeviceStatus } from '../types';
import '../devices.css';
import { AppHeader } from '../../../app/AppHeader';

const SKELETON_KEYS = ['dsk-1', 'dsk-2', 'dsk-3', 'dsk-4'] as const;
const deviceKey = (device: Device) => device.id;

export function DevicesList() {
  const { t } = useLocale();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState<string>('');
  const [customerId, setCustomerId] = useState<string>('');
  const [category, setCategory] = useState<DeviceCategory | ''>('');
  const [status, setStatus] = useState<DeviceStatus | ''>('');

  const debouncedSearch = useDebounce(searchInput, 300);

  const {
    devices,
    customers,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    refresh,
  } = useDevices({
    customer_id: customerId,
    category,
    status,
    search: debouncedSearch,
  });

  const handleClearAll = () => {
    setSearchInput('');
    setCustomerId('');
    setCategory('');
    setStatus('');
  };

  // Stable, so the memoised cards do not re-render when the list grows
  const handleSelectDevice = useCallback((device: Device) => navigate(`/devices/${device.id}`), [navigate]);
  const renderDevice = useCallback(
    (device: Device) => <DeviceCard device={device} onSelect={handleSelectDevice} />,
    [handleSelectDevice],
  );

  return (
    <div className="devices-screen">
      <AppHeader title={t.devices.title} />

      <main className="devices-body">
        <DeviceFilters
          search={searchInput}
          customerId={customerId}
          category={category}
          status={status}
          customers={customers}
          onSearchChange={setSearchInput}
          onCustomerChange={setCustomerId}
          onCategoryChange={setCategory}
          onStatusChange={setStatus}
          onClearAll={handleClearAll}
        />

        {loading ? (
          <div
            className="devices-list"
            aria-busy="true"
            aria-label={t.dashboard.loading}
          >
            {SKELETON_KEYS.map((key) => (
              <div key={key} className="device-skeleton">
                <div className="device-skeleton__row">
                  <div className="device-skeleton__line device-skeleton__title" />
                  <div className="device-skeleton__line device-skeleton__badge" />
                </div>
                <div className="device-skeleton__line device-skeleton__sub" />
              </div>
            ))}
          </div>
        ) : error ? (
          <Card className="devices-empty" role="alert">
            <span className="devices-empty__icon devices-empty__icon--danger" aria-hidden="true">
              <AlertTriangle size={24} strokeWidth={1.75} />
            </span>
            <p className="devices-empty__title">{error}</p>
            <Button
              variant="secondary"
              onClick={refresh}
              icon={<RefreshCw size={16} strokeWidth={1.75} />}
            >
              {t.dashboard.retry}
            </Button>
          </Card>
        ) : devices.length === 0 ? (
          <EmptyState
            title={t.devices.emptyTitle}
            description={t.devices.emptyDescription}
          />
        ) : (
          <>
            {/* Cards vary in height (their details wrap), so rows are not windowed by
                position; off-screen ones skip layout and paint (content-visibility) */}
            <VirtualList
              items={devices}
              getKey={deviceKey}
              renderItem={renderDevice}
              estimatedItemHeight={120}
              threshold={Number.POSITIVE_INFINITY}
              className="devices-list"
              itemClassName="devices-list__item"
              onEndReached={hasMore ? loadMore : undefined}
            />
            {loadingMore ? <p className="devices-list__more">{t.devices.loadingMore}</p> : null}
          </>
        )}
      </main>

      <AppNav active="devices" />
    </div>
  );
}
