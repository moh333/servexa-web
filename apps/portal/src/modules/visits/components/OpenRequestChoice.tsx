import { formatDate, formatNumber, interpolate, useLocale } from '@servexa/shared';
import type { ServiceRequest } from '../types';

export type RequestChoice = { kind: 'follow_up'; requestId: number } | { kind: 'new' };

interface OpenRequestChoiceProps {
  requests: readonly ServiceRequest[];
  choice: RequestChoice;
  onChange: (choice: RequestChoice) => void;
  disabled?: boolean;
}

/**
 * Asked when the device already has an open request: a follow-up visit for
 * the same fault joins it and takes the next visit number; otherwise the
 * user types a new request number.
 */
export function OpenRequestChoice({ requests, choice, onChange, disabled }: OpenRequestChoiceProps) {
  const { locale, t } = useLocale();
  const tp = t.serviceRequests.openPrompt;
  const ts = t.serviceRequests;
  const first = requests[0];
  if (!first) {
    return null;
  }
  const name = (request: ServiceRequest) => request.reference ?? ts.withoutReference;
  const chosen = choice.kind === 'follow_up' ? requests.find((r) => r.id === choice.requestId) : undefined;

  return (
    <fieldset className="portal-request-choice" disabled={disabled}>
      <legend className="portal-request-choice__question">
        {requests.length === 1 ? (
          interpolate(tp.single, { reference: name(first) })
        ) : (
          interpolate(tp.multiple, { n: formatNumber(requests.length, locale) })
        )}
      </legend>

      {requests.length === 1 ? (
        <label className="portal-request-choice__option">
          <input
            type="radio"
            name="request-choice"
            checked={choice.kind === 'follow_up'}
            onChange={() => onChange({ kind: 'follow_up', requestId: first.id })}
          />
          <span>{tp.followUp}</span>
        </label>
      ) : (
        requests.map((request) => (
          <label key={request.id} className="portal-request-choice__option">
            <input
              type="radio"
              name="request-choice"
              checked={choice.kind === 'follow_up' && choice.requestId === request.id}
              onChange={() => onChange({ kind: 'follow_up', requestId: request.id })}
            />
            <span className="portal-request-choice__request">
              <bdi dir="ltr" className="portal-request-choice__ref">{name(request)}</bdi>
              <span className="portal-muted-text">
                {interpolate(tp.row, {
                  type: request.type_label,
                  date: formatDate(request.opened_on, locale),
                  n: formatNumber(request.visits_count, locale),
                })}
              </span>
            </span>
          </label>
        ))
      )}

      <label className="portal-request-choice__option">
        <input
          type="radio"
          name="request-choice"
          checked={choice.kind === 'new'}
          onChange={() => onChange({ kind: 'new' })}
        />
        <span>{tp.newRequest}</span>
      </label>

      {chosen ? (
        <p className="portal-request-choice__next">
          {interpolate(tp.nextVisit, {
            n: formatNumber(chosen.visits_count + 1, locale),
            reference: name(chosen),
          })}
        </p>
      ) : null}
    </fieldset>
  );
}
