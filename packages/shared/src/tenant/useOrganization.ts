import { useEffect, useState } from 'react';
import { tenantFromHost } from '../lib/tenantHost';
import {
  cachedOrganizationLogo,
  cachedOrganizationName,
  lookupOrganization,
  type OrganizationState,
} from './organization';

/**
 * The organization this subdomain belongs to, for the login screen: its
 * name to show, or that there is none behind this address.
 */
export function useOrganization(explicitCode?: string | null): { code: string | null; state: OrganizationState } {
  // The hostname's tenant by default; a signed-in screen passes the session's
  const [code] = useState<string | null>(() => (explicitCode === undefined ? tenantFromHost() : explicitCode));
  const [state, setState] = useState<OrganizationState>(() =>
    code
      ? { status: 'loading', name: cachedOrganizationName(code), logo: cachedOrganizationLogo(code) }
      : { status: 'none', name: null, logo: null },
  );

  useEffect(() => {
    if (!code) {
      return;
    }
    let active = true;
    void lookupOrganization(code).then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [code]);

  return { code, state };
}
