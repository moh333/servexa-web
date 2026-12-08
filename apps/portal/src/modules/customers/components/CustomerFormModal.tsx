import { useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Hash,
  MapPin,
  Navigation,
  Phone,
  X,
} from 'lucide-react';
import {
  AREA_CODES,
  Button,
  Input,
  Select,
  isAreaCode,
  interpolate,
  useLocale,
  type AreaCode,
  type ParsedApiError,
} from '@servexa/shared';
import type { Customer, CustomerPayload } from '../types';
import '../customers.css';

const KNOWN_CUSTOMER_FIELDS = new Set([
  'code',
  'name',
  'city',
  'governorate',
  'area_code',
  'address',
  'phone',
]);

export interface CustomerFormModalProps {
  open: boolean;
  initialCustomer: Customer | null;
  saving: boolean;
  apiError: ParsedApiError | null;
  onSubmit: (payload: CustomerPayload) => Promise<void>;
  onClose: () => void;
}

export function CustomerFormModal({
  open,
  initialCustomer,
  saving,
  apiError,
  onSubmit,
  onClose,
}: CustomerFormModalProps) {
  const { t } = useLocale();
  const titleId = useId();
  const isEdit = Boolean(initialCustomer);

  const [name, setName] = useState<string>(() => initialCustomer?.name ?? '');
  const [code, setCode] = useState<string>(() => initialCustomer?.code ?? '');
  const [areaCode, setAreaCode] = useState<AreaCode | ''>(() =>
    isAreaCode(initialCustomer?.area_code) ? initialCustomer.area_code : '',
  );
  // A governorate typed before the 27 were a list, that matched none of them
  const unmatchedGovernorate =
    initialCustomer && !initialCustomer.area_code && initialCustomer.governorate?.trim()
      ? initialCustomer.governorate.trim()
      : null;
  const [city, setCity] = useState<string>(() => initialCustomer?.city ?? '');
  const [phone, setPhone] = useState<string>(
    () => initialCustomer?.phone ?? '',
  );
  const [address, setAddress] = useState<string>(
    () => initialCustomer?.address ?? '',
  );

  if (!open) {
    return null;
  }

  const fieldError = (key: string): string | undefined => {
    const list = apiError?.errors?.[key];
    return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
  };

  const unmatchedErrors: string[] = [];
  if (apiError?.errors) {
    for (const [key, messages] of Object.entries(apiError.errors)) {
      if (!KNOWN_CUSTOMER_FIELDS.has(key) && Array.isArray(messages)) {
        for (const msg of messages) {
          if (msg) {
            unmatchedErrors.push(msg);
          }
        }
      }
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    await onSubmit({
      name: name.trim(),
      code: code.trim() ? code.trim() : null,
      area_code: areaCode === '' ? null : areaCode,
      governorate: areaCode === '' ? unmatchedGovernorate : null,
      city: city.trim(),
      phone: phone.trim() ? phone.trim() : null,
      address: address.trim() ? address.trim() : null,
    });
  };

  return (
    <div
      className="portal-modal-backdrop"
      onClick={() => {
        if (!saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="portal-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="portal-modal__header">
          <h2 id={titleId} className="portal-modal__title">
            {isEdit
              ? t.portal.customers.editCustomer
              : t.portal.customers.addCustomer}
          </h2>
          <Button
            variant="ghost"
            size="md"
            iconOnly
            icon={<X size={18} strokeWidth={1.75} aria-hidden="true" />}
            disabled={saving}
            onClick={onClose}
            aria-label={t.controls.closeSheet}
          />
        </header>

        <form onSubmit={handleSubmit} noValidate className="portal-modal__form">
          <div className="portal-modal__body">
            {apiError?.message || unmatchedErrors.length > 0 ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  {apiError?.message ? <p>{apiError.message}</p> : null}
                  {unmatchedErrors.length > 0 ? (
                    <ul>
                      {unmatchedErrors.map((msg, idx) => (
                        <li key={`${idx}-${msg}`}>{msg}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="portal-modal-grid">
              <Input
                label={t.portal.customers.fields.name}
                placeholder={t.portal.customers.fields.namePlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                leadingIcon={<Building2 size={20} strokeWidth={1.75} />}
                error={fieldError('name')}
                disabled={saving}
                required
              />

              <Input
                label={t.portal.customers.fields.code}
                placeholder={t.portal.customers.fields.codePlaceholder}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                leadingIcon={<Hash size={20} strokeWidth={1.75} />}
                error={fieldError('code')}
                dir="ltr"
                disabled={saving}
              />

              <Select
                label={t.portal.customers.fields.governorate}
                value={areaCode}
                onChange={(e) => setAreaCode(isAreaCode(e.target.value) ? e.target.value : '')}
                leadingIcon={<MapPin size={20} strokeWidth={1.75} />}
                error={fieldError('area_code') ?? fieldError('governorate')}
                disabled={saving}
              >
                <option value="">
                  {unmatchedGovernorate
                    ? interpolate(t.portal.customers.fields.unmatchedGovernorate, { name: unmatchedGovernorate })
                    : t.portal.customers.fields.selectGovernorate}
                </option>
                {AREA_CODES.map((code) => (
                  <option key={code} value={code}>
                    {t.serviceRequests.areas[code]}
                  </option>
                ))}
              </Select>

              <Input
                label={t.portal.customers.fields.city}
                placeholder={t.portal.customers.fields.cityPlaceholder}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                leadingIcon={<Navigation size={20} strokeWidth={1.75} />}
                error={fieldError('city')}
                disabled={saving}
                required
              />

              <Input
                label={t.portal.customers.fields.phone}
                placeholder={t.portal.customers.fields.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leadingIcon={<Phone size={20} strokeWidth={1.75} />}
                error={fieldError('phone')}
                dir="ltr"
                disabled={saving}
              />

              <Input
                label={t.portal.customers.fields.address}
                placeholder={t.portal.customers.fields.addressPlaceholder}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                leadingIcon={<MapPin size={20} strokeWidth={1.75} />}
                error={fieldError('address')}
                disabled={saving}
              />
            </div>
          </div>

          <footer className="portal-modal__footer">
            <Button
              size="lg"
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={onClose}
            >
              {t.portal.common.cancel}
            </Button>
            <Button size="lg" type="submit" variant="primary" loading={saving}>
              {saving
                ? t.portal.customers.actions.saving
                : t.portal.customers.actions.save}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}
