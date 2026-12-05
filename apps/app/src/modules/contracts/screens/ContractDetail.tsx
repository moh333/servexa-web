import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import {
  Button,
  Card,
  Spinner,
  StatusBadge,
  WarrantyBadge,
  describeReference,
  formatNumber,
  useLocale,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { useContract } from '../hooks/useContract';
import '../contracts.css';
import '../../devices/devices.css';
import { AppHeader } from '../../../app/AppHeader';

/**
 * A contract, read-only: reached from a device or a visit, to see what it
 * covers. Changing contracts is the portal's job.
 */
export function ContractDetail() {
  const { id } = useParams<{ id: string }>();
  const contractId = id ? Number(id) : null;
  const { locale, t } = useLocale();
  const tc = t.contracts;
  const { contract, devices, loading, error, reload } = useContract(contractId);

  const row = (label: string, value: string | null | undefined, ltr = false) => (
    <div className="device-detail-row">
      <span className="device-detail-row__label">{label}</span>
      <span className={`device-detail-row__value${ltr ? ' device-detail-row__value--ltr' : ''}`}>
        {value || tc.fields.notSpecified}
      </span>
    </div>
  );

  return (
    <div className="devices-screen">
      <AppHeader title={contract?.reference ?? tc.contractDetails} />

      <main className="devices-body">
        {loading ? (
          <Card className="devices-empty">
            <Spinner size="lg" label={t.dashboard.loading} />
          </Card>
        ) : error || !contract ? (
          <Card className="devices-empty" role="alert">
            <span className="devices-empty__icon devices-empty__icon--danger" aria-hidden="true">
              <AlertTriangle size={24} strokeWidth={1.75} />
            </span>
            <p className="devices-empty__title">{error ?? t.errors.contractLoadFailed}</p>
            <Button variant="secondary" onClick={reload} icon={<RefreshCw size={16} strokeWidth={1.75} />}>
              {t.dashboard.retry}
            </Button>
          </Card>
        ) : (
          <Card>
            <div className="device-detail-header">
              <div className="device-detail-header__badges">
                <StatusBadge status={contract.status} label={contract.status_label} />
                <WarrantyBadge
                  warrantyEndsAt={contract.ends_at}
                  warrantyDaysRemaining={contract.warranty_days_remaining}
                  showAlways
                />
              </div>
              <h2 className="device-detail-header__name">{contract.reference}</h2>
              {contract.reference_parts ? (
                <p className="device-detail-header__sub" title={tc.referenceDecodedLabel}>
                  {describeReference(contract.reference_parts, tc.referenceDecoded, (n) => formatNumber(n, locale))}
                </p>
              ) : null}
            </div>

            <div className="device-detail-list">
              {row(
                tc.fields.customer,
                contract.customer ? `${contract.customer.name} (${contract.customer.city})` : null,
              )}
              {row(tc.fields.coverageType, contract.coverage_type_label)}
              {contract.coverage_type === 'certificate'
                ? row(tc.fields.certificateNumber, contract.certificate_number)
                : null}
              {row(tc.fields.startsAt, contract.starts_at, true)}
              {row(tc.fields.endsAt, contract.ends_at, true)}
              {row(tc.fields.coverageNotes, contract.coverage_notes)}
            </div>

            <section className="contract-devices-section" aria-label={tc.fields.devices}>
              <div className="contract-devices-section__header">
                <h3 className="contract-devices-section__title">{tc.fields.devices}</h3>
              </div>
              {devices.length === 0 ? (
                <p className="contract-device-empty">{tc.fields.noDevicesCovered}</p>
              ) : (
                <div className="contract-covered-list">
                  {devices.map((device) => (
                    <div key={device.id} className="contract-covered-item">
                      <div className="contract-covered-item__info">
                        <Link to={`/devices/${device.id}`} className="contract-covered-item__name">
                          {device.name}
                        </Link>
                        <span className="contract-covered-item__serial">{device.serial_number}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </Card>
        )}
      </main>

      <AppNav active={null} />
    </div>
  );
}
