import { useId } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Input, describeReference, formatNumber, useLocale } from '@servexa/shared';
import { useReferenceDescription } from '../hooks/useReferenceDescription';

interface ReferenceFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** For the warning when the reference names another governorate than the customer's. */
  deviceId: number | null;
  disabled?: boolean;
  /** The server's error on save. */
  error?: string;
}

/**
 * The request number, typed in full. Beneath it, as it is typed, what it
 * reads as, what is wrong with it, or a warning that does not stop saving.
 */
export function ReferenceField({ value, onChange, deviceId, disabled, error }: ReferenceFieldProps) {
  const { locale, t } = useLocale();
  const ts = t.serviceRequests;
  const statusId = useId();
  const { description, checking } = useReferenceDescription(value, deviceId);
  const problem = description?.problems[0];

  return (
    <div className="portal-reference-field">
      <Input
        label={ts.reference}
        placeholder={ts.referencePlaceholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        dir="ltr"
        autoComplete="off"
        spellCheck={false}
        maxLength={20}
        error={error ?? (problem ? ts.problems[problem] : undefined)}
        helperText={value.trim() === '' ? ts.referenceHelper : undefined}
        aria-describedby={statusId}
        required
      />
      <div id={statusId} aria-live="polite" className="portal-reference-field__status">
        {value.trim() !== '' && checking ? (
          <p className="portal-reference-field__decoded portal-muted-text">{ts.checking}</p>
        ) : null}
        {description?.parts ? (
          <p className="portal-reference-field__decoded" title={ts.decodedLabel}>
            {describeReference(description.parts, ts.decoded, (n) => formatNumber(n, locale))}
          </p>
        ) : null}
        {description && description.problems.length === 0
          ? description.warnings.map((warning) => (
              <p key={warning.code} className="portal-reference-field__warning" role="status">
                <AlertTriangle size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{warning.message}</span>
              </p>
            ))
          : null}
      </div>
    </div>
  );
}
