import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BellRing,
  Building2,
  CalendarDays,
  CheckCircle2,
  Languages,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Shield,
} from 'lucide-react';
import {
  buttonClassName,
  Button,
  Card,
  ConfirmDialog,
  Input,
  PageHeader,
  Select,
  Spinner,
  apiError,
  interpolate,
  selectPlural,
  useLocale,
  useRole,
  type ParsedApiError,
} from '@servexa/shared';
import { getSettings, getTimezones, updateSettings } from '../api/settings.api';
import { LogoSettings } from '../components/LogoSettings';
import { TimezoneSelect } from '../components/TimezoneSelect';
import { setTenantSettings } from '../hooks/useTenantSettings';
import type {
  TenantLocale,
  TenantSettings,
  TenantSettingsPayload,
  TimezoneOption,
} from '../types';
import { WEEKDAY_KEYS, WEEK_START_ORDER } from '../utils';
import { PortalPageBar } from '../../../app/PortalPageBar';
import '../settings.css';
import { teamHref } from '../../team/teamTabs';

interface SettingsForm {
  timezone: string;
  company_name: string;
  company_phone: string;
  company_email: string;
  company_address: string;
  default_locale: TenantLocale;
  week_starts_on: number;
  visit_reminder_days: string;
  contract_alert_days: string;
  engineer_alert_days: string;
}

const LOCALES: readonly TenantLocale[] = ['ar', 'en'];

function toForm(settings: TenantSettings): SettingsForm {
  return {
    timezone: settings.timezone,
    company_name: settings.company_name ?? '',
    company_phone: settings.company_phone ?? '',
    company_email: settings.company_email ?? '',
    company_address: settings.company_address ?? '',
    default_locale: settings.default_locale,
    week_starts_on: settings.week_starts_on,
    visit_reminder_days: String(settings.visit_reminder_days),
    contract_alert_days: String(settings.contract_alert_days),
    engineer_alert_days: String(settings.engineer_alert_days),
  };
}

function optionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** Empty stays null, so the API answers "required" rather than saving zero. */
function optionalInteger(value: string): number | null {
  return value.trim() === '' ? null : Number(value);
}

function toPayload(form: SettingsForm): TenantSettingsPayload {
  return {
    timezone: form.timezone,
    company_name: optionalText(form.company_name),
    company_phone: optionalText(form.company_phone),
    company_email: optionalText(form.company_email),
    company_address: optionalText(form.company_address),
    default_locale: form.default_locale,
    week_starts_on: form.week_starts_on,
    visit_reminder_days: optionalInteger(form.visit_reminder_days),
    contract_alert_days: optionalInteger(form.contract_alert_days),
    engineer_alert_days: optionalInteger(form.engineer_alert_days),
  };
}

function fieldError(error: ParsedApiError | null, key: keyof SettingsForm): string | undefined {
  const list = error?.errors?.[key];
  return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
}

function SettingsGroup({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className="portal-settings-group">
      <header className="portal-settings-group__head">
        <span className="portal-settings-group__icon" aria-hidden="true">
          {icon}
        </span>
        <div>
          <h2 className="portal-settings-group__title">{title}</h2>
          <p className="portal-settings-group__description">{description}</p>
        </div>
      </header>
      <div className="portal-settings-group__fields">{children}</div>
    </Card>
  );
}

/**
 * The tenant's settings on one page: considered, infrequent changes. A
 * timezone change asks for confirmation, since it changes what every date
 * on every screen means.
 */
export function SettingsScreen() {
  const { locale, t } = useLocale();
  const ts = t.portal.settings;
  const { can } = useRole();
  const formId = useId();

  const [loadKey, setLoadKey] = useState<number>(0);
  const [loadedKey, setLoadedKey] = useState<number>(-1);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState<TenantSettings | null>(null);
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [timezones, setTimezones] = useState<TimezoneOption[] | null>(null);
  const [timezonesError, setTimezonesError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<ParsedApiError | null>(null);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [confirmingTimezone, setConfirmingTimezone] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    getSettings()
      .then((settings) => {
        if (active) {
          setSaved(settings);
          setForm(toForm(settings));
          setTenantSettings(settings);
          setLoadError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(apiError(err, ts.loadFailed).message);
        }
      })
      .finally(() => {
        if (active) {
          setLoadedKey(loadKey);
        }
      });

    return () => {
      active = false;
    };
  }, [loadKey, ts.loadFailed]);

  useEffect(() => {
    let active = true;

    getTimezones()
      .then((list) => {
        if (active) {
          setTimezones(list);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setTimezonesError(apiError(err, ts.regional.timezonesLoadFailed).message);
        }
      });

    return () => {
      active = false;
    };
  }, [ts.regional.timezonesLoadFailed]);

  const dirty = useMemo(() => {
    if (!saved || !form) {
      return false;
    }
    return JSON.stringify(toPayload(form)) !== JSON.stringify(toPayload(toForm(saved)));
  }, [saved, form]);

  const loading = loadedKey !== loadKey;

  const update = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSavedNotice(false);
  };

  const save = async () => {
    if (!form) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const next = await updateSettings(toPayload(form));
      setSaved(next);
      setForm(toForm(next));
      setTenantSettings(next);
      setSavedNotice(true);
      setConfirmingTimezone(false);
    } catch (err: unknown) {
      setSaveError(apiError(err, ts.saveFailed));
      setConfirmingTimezone(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dirty || saving || !form || !saved) {
      return;
    }
    if (form.timezone !== saved.timezone) {
      setConfirmingTimezone(true);
      return;
    }
    void save();
  };

  const handleCancel = () => {
    if (saved) {
      setForm(toForm(saved));
    }
    setSaveError(null);
  };

  const header = (
    <PageHeader
      title={ts.title}
      subtitle={ts.subtitle}
      actions={
        can('manage_users') ? (
          <Link to={teamHref('roles')} className={buttonClassName({ variant: 'secondary' })}>
            <Shield size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.portal.roles.manageRoles}</span>
          </Link>
        ) : undefined
      }
    />
  );

  if (loading && !form) {
    return (
      <div className="portal-settings-screen">
        {header}
        <div className="portal-settings-loading">
          <Spinner />
        </div>
      </div>
    );
  }

  if (!form || !saved) {
    return (
      <div className="portal-settings-screen">
        {header}
        <Card className="portal-settings-error" role="alert">
          <AlertTriangle size={24} strokeWidth={1.75} aria-hidden="true" />
          <p>{loadError ?? ts.loadFailed}</p>
          <Button
            variant="secondary"
            icon={<RefreshCw size={16} strokeWidth={1.75} />}
            onClick={() => setLoadKey((key) => key + 1)}
          >
            {ts.retry}
          </Button>
        </Card>
      </div>
    );
  }

  const days = (value: string): string | null => {
    const count = Number(value);
    if (value.trim() === '' || !Number.isInteger(count) || count < 0) {
      return null;
    }
    return count === 0 ? null : selectPlural(ts.alerts.days, count, locale);
  };
  const reminderPreview =
    form.visit_reminder_days.trim() === '0' ? ts.alerts.sameDay : days(form.visit_reminder_days);
  const alertPreview = days(form.contract_alert_days);
  const engineerAlertPreview = days(form.engineer_alert_days);
  const errorFor = (key: keyof SettingsForm) => fieldError(saveError, key);
  const fieldErrorCount = saveError ? Object.keys(saveError.errors ?? {}).length : 0;

  return (
    <div className="portal-settings-screen">
      {header}

      <form
        id={formId}
        className="portal-settings-form"
        onSubmit={handleSubmit}
        noValidate
      >
        {savedNotice ? (
          <div className="portal-alert portal-alert--success" role="status">
            <CheckCircle2 size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>{ts.saved}</span>
          </div>
        ) : null}
        {saveError ? (
          <div className="portal-alert portal-alert--error" role="alert">
            <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>{fieldErrorCount > 0 ? ts.saveFailed : saveError.message}</span>
          </div>
        ) : null}

        <SettingsGroup
          icon={<Building2 size={20} strokeWidth={1.75} />}
          title={ts.company.title}
          description={ts.company.description}
        >
          {saved ? (
            <LogoSettings
              settings={saved}
              onSaved={(next) => {
                setSaved(next);
                setTenantSettings(next);
              }}
            />
          ) : null}
          <div className="portal-settings-field--wide">
            <Input
              label={ts.company.name}
              placeholder={ts.company.namePlaceholder}
              value={form.company_name}
              onChange={(event) => update('company_name', event.target.value)}
              leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
              error={errorFor('company_name')}
              maxLength={255}
            />
          </div>
          <Input
            label={ts.company.phone}
            type="tel"
            dir="ltr"
            value={form.company_phone}
            onChange={(event) => update('company_phone', event.target.value)}
            leadingIcon={<Phone size={18} strokeWidth={1.75} />}
            error={errorFor('company_phone')}
            maxLength={50}
          />
          <Input
            label={ts.company.email}
            type="email"
            dir="ltr"
            value={form.company_email}
            onChange={(event) => update('company_email', event.target.value)}
            leadingIcon={<Mail size={18} strokeWidth={1.75} />}
            error={errorFor('company_email')}
            maxLength={255}
          />
          <div className="portal-settings-field--wide">
            <Input
              label={ts.company.address}
              value={form.company_address}
              onChange={(event) => update('company_address', event.target.value)}
              leadingIcon={<MapPin size={18} strokeWidth={1.75} />}
              error={errorFor('company_address')}
              maxLength={255}
            />
          </div>
        </SettingsGroup>

        <SettingsGroup
          icon={<Languages size={20} strokeWidth={1.75} />}
          title={ts.regional.title}
          description={ts.regional.description}
        >
          <div className="portal-settings-field--wide">
            <TimezoneSelect
              value={form.timezone}
              onChange={(timezone) => update('timezone', timezone)}
              options={timezones}
              loadError={timezonesError}
              error={errorFor('timezone')}
            />
          </div>
          <Select
            label={ts.regional.defaultLocale}
            helperText={ts.regional.defaultLocaleHint}
            value={form.default_locale}
            onChange={(event) => update('default_locale', event.target.value as TenantLocale)}
            leadingIcon={<Languages size={18} strokeWidth={1.75} />}
            error={errorFor('default_locale')}
          >
            {LOCALES.map((value) => (
              <option key={value} value={value}>
                {ts.regional.locales[value]}
              </option>
            ))}
          </Select>
          <Select
            label={ts.regional.weekStartsOn}
            helperText={ts.regional.weekStartsOnHint}
            value={String(form.week_starts_on)}
            onChange={(event) => update('week_starts_on', Number(event.target.value))}
            leadingIcon={<CalendarDays size={18} strokeWidth={1.75} />}
            error={errorFor('week_starts_on')}
          >
            {WEEK_START_ORDER.map((day) => (
              <option key={day} value={String(day)}>
                {ts.regional.weekdays[WEEKDAY_KEYS[day]]}
              </option>
            ))}
          </Select>
        </SettingsGroup>

        <SettingsGroup
          icon={<BellRing size={20} strokeWidth={1.75} />}
          title={ts.alerts.title}
          description={ts.alerts.description}
        >
          <div className="portal-settings-days">
            <Input
              label={ts.alerts.contractAlertDays}
              helperText={ts.alerts.contractAlertDaysHint}
              type="number"
              inputMode="numeric"
              min={1}
              max={180}
              step={1}
              value={form.contract_alert_days}
              onChange={(event) => update('contract_alert_days', event.target.value)}
              error={errorFor('contract_alert_days')}
            />
            {alertPreview ? (
              <span className="portal-settings-days__preview" aria-live="polite">
                {alertPreview}
              </span>
            ) : null}
          </div>
          <div className="portal-settings-days">
            <Input
              label={ts.alerts.engineerAlertDays}
              helperText={ts.alerts.engineerAlertDaysHint}
              type="number"
              inputMode="numeric"
              min={1}
              max={180}
              step={1}
              value={form.engineer_alert_days}
              onChange={(event) => update('engineer_alert_days', event.target.value)}
              error={errorFor('engineer_alert_days')}
            />
            {engineerAlertPreview ? (
              <span className="portal-settings-days__preview" aria-live="polite">
                {engineerAlertPreview}
              </span>
            ) : null}
          </div>
          <div className="portal-settings-days">
            <Input
              label={ts.alerts.visitReminderDays}
              helperText={ts.alerts.visitReminderDaysHint}
              type="number"
              inputMode="numeric"
              min={0}
              max={30}
              step={1}
              value={form.visit_reminder_days}
              onChange={(event) => update('visit_reminder_days', event.target.value)}
              error={errorFor('visit_reminder_days')}
            />
            {reminderPreview ? (
              <span className="portal-settings-days__preview" aria-live="polite">
                {reminderPreview}
              </span>
            ) : null}
          </div>
        </SettingsGroup>

      </form>

      {/* Pinned under the scroll area, never over the form */}
      <PortalPageBar label={ts.title}>
        <div className="portal-settings-actions">
          <span className="portal-settings-actions__state" aria-live="polite">
            {dirty ? ts.unsaved : ts.unchanged}
          </span>
          <div className="portal-settings-actions__buttons">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              disabled={!dirty || saving}
            >
              {ts.cancel}
            </Button>
            <Button type="submit" form={formId} loading={saving} disabled={!dirty || saving}>
              {ts.save}
            </Button>
          </div>
        </div>
      </PortalPageBar>

      <ConfirmDialog
        open={confirmingTimezone}
        title={ts.confirmTimezone.title}
        message={interpolate(ts.confirmTimezone.message, {
          from: saved.timezone,
          to: form.timezone,
        })}
        confirmLabel={ts.confirmTimezone.confirm}
        loading={saving}
        onConfirm={() => void save()}
        onClose={() => setConfirmingTimezone(false)}
      />
    </div>
  );
}
