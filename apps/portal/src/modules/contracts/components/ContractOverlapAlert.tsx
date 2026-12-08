import { Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { interpolate, useLocale } from '@servexa/shared';
import type { ContractMutationError } from '../hooks/useContractMutations';

/**
 * The API's overlap rejection as it sent it: one message per conflicting
 * contract, each naming its reference and dates, with a link to it.
 */
export function ContractOverlapAlert({
  error,
  onNavigate,
}: {
  error: ContractMutationError;
  /** Called before following a link, so the open dialog can close. */
  onNavigate: () => void;
}) {
  const { t } = useLocale();
  const messages = error.errors?.device_ids;
  const perConflict = Array.isArray(messages) && messages.length === error.conflicts.length;

  return (
    <div className="portal-alert portal-alert--error" role="alert">
      <AlertCircle size={20} strokeWidth={1.75} aria-hidden="true" />
      <div className="portal-contract-overlap">
        {perConflict ? null : <p>{error.message}</p>}
        <ul>
          {error.conflicts.map((conflict, index) => (
            <li key={`${conflict.device_id}-${conflict.contract_id}`}>
              {perConflict ? <span>{messages[index]} </span> : null}
              <Link to={`/contracts/${conflict.contract_id}`} onClick={onNavigate} className="portal-contract-overlap__link">
                {interpolate(t.portal.contracts.overlap.openContract, { reference: conflict.reference ?? `#${conflict.contract_id}` })}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
