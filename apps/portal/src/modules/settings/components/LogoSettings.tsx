import { useId, useRef, useState, type ChangeEvent } from 'react';
import { CheckCircle2, ImageOff, Trash2, Upload } from 'lucide-react';
import { Button, apiError, useLocale } from '@servexa/shared';
import { removeLogo, uploadLogo, type LogoVariant } from '../api/settings.api';
import type { TenantSettings } from '../types';

interface LogoSettingsProps {
  settings: TenantSettings;
  onSaved: (next: TenantSettings) => void;
}

const ACCEPT = 'image/png,image/jpeg,image/webp';

/**
 * The company logo, in the Company group above its name: the current logo
 * previewed on a light and a dark surface (whatever theme the uploader is
 * in), so a mark that disappears on dark is seen here before customers see
 * it; then the optional dark-mode variant beneath.
 */
export function LogoSettings({ settings, onSaved }: LogoSettingsProps) {
  const { t } = useLocale();
  const tl = t.portal.settings.company.logo;
  const titleId = useId();
  const darkTitleId = useId();
  const statusId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pendingVariant, setPendingVariant] = useState<LogoVariant>('default');
  const [busy, setBusy] = useState<{ variant: LogoVariant; action: 'upload' | 'remove' } | null>(null);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const logoUrl = settings.logo_url ?? null;
  const darkUrl = settings.logo_dark_url ?? null;
  const canUpdate = settings.can_update;

  const choose = (variant: LogoVariant) => {
    setPendingVariant(variant);
    inputRef.current?.click();
  };

  const run = async (variant: LogoVariant, action: 'upload' | 'remove', request: () => Promise<TenantSettings>) => {
    setBusy({ variant, action });
    setStatus(null);
    try {
      onSaved(await request());
      setStatus({ tone: 'ok', text: action === 'upload' ? tl.uploaded : tl.removed });
    } catch (err: unknown) {
      const parsed = apiError(err, tl.failed);
      setStatus({ tone: 'error', text: parsed.errors.file?.[0] ?? parsed.message });
    } finally {
      setBusy(null);
    }
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so choosing the same file again still fires a change
    event.target.value = '';
    if (file) {
      void run(pendingVariant, 'upload', () => uploadLogo(file, pendingVariant));
    }
  };

  const isBusy = (variant: LogoVariant, action: 'upload' | 'remove') =>
    busy?.variant === variant && busy.action === action;

  // The dark swatch shows what dark mode will: the dark variant, else the logo on its plate
  const darkPreview = darkUrl ?? logoUrl;
  const onPlate = !darkUrl && Boolean(logoUrl);

  return (
    <section className="portal-logo-settings portal-settings-field--wide" aria-labelledby={titleId}>
      <div className="portal-logo-settings__intro">
        <h3 id={titleId} className="portal-logo-settings__title">
          {tl.title}
        </h3>
        <p className="portal-logo-settings__hint">{tl.hint}</p>
      </div>

      <div className="portal-logo-settings__swatches">
        <figure className="portal-logo-swatch portal-logo-swatch--light">
          <div className="portal-logo-swatch__stage">
            {logoUrl ? (
              <img className="portal-logo-swatch__img" src={logoUrl} alt={tl.previewLight} />
            ) : (
              <span className="portal-logo-swatch__empty">
                <ImageOff size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
            )}
          </div>
          <figcaption className="portal-logo-swatch__caption">{tl.onLight}</figcaption>
        </figure>
        <figure className="portal-logo-swatch portal-logo-swatch--dark">
          <div className="portal-logo-swatch__stage">
            {darkPreview ? (
              <span className={onPlate ? 'portal-logo-swatch__plate' : undefined}>
                <img className="portal-logo-swatch__img" src={darkPreview} alt={tl.previewDark} />
              </span>
            ) : (
              <span className="portal-logo-swatch__empty">
                <ImageOff size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
            )}
          </div>
          <figcaption className="portal-logo-swatch__caption">{tl.onDark}</figcaption>
        </figure>
      </div>

      {logoUrl && !onPlate ? null : (
        <p className="portal-logo-settings__note">{logoUrl ? tl.plateNote : tl.none}</p>
      )}
      <p className="portal-logo-settings__note">{tl.formats}</p>

      {canUpdate ? (
        <div className="ui-button-row portal-logo-settings__actions">
          <Button
            variant="secondary"
            icon={<Upload size={16} strokeWidth={1.75} aria-hidden="true" />}
            loading={isBusy('default', 'upload')}
            disabled={busy !== null}
            onClick={() => choose('default')}
            aria-describedby={statusId}
          >
            {logoUrl ? tl.replace : tl.upload}
          </Button>
          {logoUrl ? (
            <Button
              variant="ghost"
              icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
              loading={isBusy('default', 'remove')}
              disabled={busy !== null}
              onClick={() => void run('default', 'remove', () => removeLogo('default'))}
            >
              {tl.remove}
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="portal-logo-settings__dark" aria-labelledby={darkTitleId} role="group">
        <h4 id={darkTitleId} className="portal-logo-settings__subtitle">
          {tl.darkTitle}
        </h4>
        <p className="portal-logo-settings__hint">{tl.darkHint}</p>
        {darkUrl ? null : <p className="portal-logo-settings__note">{tl.darkNone}</p>}
        {canUpdate ? (
          <div className="ui-button-row portal-logo-settings__actions">
            <Button
              variant="secondary"
              icon={<Upload size={16} strokeWidth={1.75} aria-hidden="true" />}
              loading={isBusy('dark', 'upload')}
              disabled={busy !== null}
              onClick={() => choose('dark')}
              aria-describedby={statusId}
            >
              {darkUrl ? tl.replace : tl.darkUpload}
            </Button>
            {darkUrl ? (
              <Button
                variant="ghost"
                icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
                loading={isBusy('dark', 'remove')}
                disabled={busy !== null}
                onClick={() => void run('dark', 'remove', () => removeLogo('dark'))}
              >
                {tl.remove}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <p
        id={statusId}
        className={`portal-logo-settings__status${status ? ` portal-logo-settings__status--${status.tone}` : ''}`}
        role={status?.tone === 'error' ? 'alert' : 'status'}
      >
        {status?.tone === 'ok' ? <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" /> : null}
        {status?.text}
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="portal-logo-settings__input"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleFile}
      />
    </section>
  );
}
