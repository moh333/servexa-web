import axios from 'axios';
import { client } from '../lib/client';

export interface TenantPublic {
  name: string;
  logo_url?: string | null;
  logo_dark_url?: string | null;
}

/**
 * The organization's own mark: a logo, and optionally one drawn for dark
 * backgrounds. Null when it has uploaded neither.
 */
export interface TenantLogo {
  url: string | null;
  darkUrl: string | null;
}

/**
 * Where the login screen stands with the organization in the hostname:
 * - none: not on a tenant subdomain (the code is typed, or stored)
 * - loading: asked, no answer yet (`name` may hold the last one seen)
 * - found: an active organization, with its name
 * - not_found: unknown or inactive (the API does not say which)
 * - unavailable: offline or refused; the form shows, without a name
 */
export type OrganizationState =
  | { status: 'none'; name: null; logo: null }
  | { status: 'loading'; name: string | null; logo: TenantLogo | null }
  | { status: 'found'; name: string; logo: TenantLogo | null }
  | { status: 'not_found'; name: null; logo: null }
  | { status: 'unavailable'; name: string | null; logo: TenantLogo | null };

const NAME_CACHE_PREFIX = 'servexa_org_name:';
const LOGO_CACHE_PREFIX = 'servexa_org_logo:';

/** A logo from API fields; null when neither variant is set. */
export function tenantLogoFrom(url: unknown, darkUrl: unknown): TenantLogo | null {
  const clean = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);
  const logo = { url: clean(url), darkUrl: clean(darkUrl) };
  return logo.url || logo.darkUrl ? logo : null;
}

/** The logo last seen for a code, so a returning visitor sees it at once, and offline. */
export function cachedOrganizationLogo(code: string): TenantLogo | null {
  try {
    const raw = localStorage.getItem(LOGO_CACHE_PREFIX + code);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<TenantLogo>;
    return tenantLogoFrom(parsed.url, parsed.darkUrl);
  } catch {
    return null;
  }
}

function cacheOrganizationLogo(code: string, logo: TenantLogo | null): void {
  try {
    if (logo) {
      localStorage.setItem(LOGO_CACHE_PREFIX + code, JSON.stringify(logo));
    } else {
      localStorage.removeItem(LOGO_CACHE_PREFIX + code);
    }
  } catch {
    // ignore storage errors
  }
}

/** The name last seen for a code, so an offline login screen still shows it. */
export function cachedOrganizationName(code: string): string | null {
  try {
    return localStorage.getItem(NAME_CACHE_PREFIX + code);
  } catch {
    return null;
  }
}

function cacheOrganizationName(code: string, name: string | null): void {
  try {
    if (name) {
      localStorage.setItem(NAME_CACHE_PREFIX + code, name);
    } else {
      localStorage.removeItem(NAME_CACHE_PREFIX + code);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * One lookup per organization per session, shared by every caller: the
 * endpoint is rate limited per IP, and the app header mounts on every
 * screen. A failed or offline answer is not kept, so the next caller retries.
 */
const sessionLookups = new Map<string, Promise<OrganizationState>>();

/** GET /tenants/{code}/public: public, rate limited, the name and logo only. */
export function lookupOrganization(code: string): Promise<OrganizationState> {
  const known = sessionLookups.get(code);
  if (known) {
    return known;
  }
  const lookup = requestOrganization(code).then((state) => {
    if (state.status === 'unavailable') {
      sessionLookups.delete(code);
    }
    return state;
  });
  sessionLookups.set(code, lookup);
  return lookup;
}

async function requestOrganization(code: string): Promise<OrganizationState> {
  const offline = (): OrganizationState => ({
    status: 'unavailable',
    name: cachedOrganizationName(code),
    logo: cachedOrganizationLogo(code),
  });
  try {
    const response = await client.get<TenantPublic>(`/tenants/${encodeURIComponent(code)}/public`);
    const name = typeof response.data?.name === 'string' && response.data.name.trim() ? response.data.name.trim() : null;
    if (!name) {
      return offline();
    }
    const logo = tenantLogoFrom(response.data.logo_url, response.data.logo_dark_url);
    cacheOrganizationName(code, name);
    cacheOrganizationLogo(code, logo);
    return { status: 'found', name, logo };
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      cacheOrganizationName(code, null);
      cacheOrganizationLogo(code, null);
      return { status: 'not_found', name: null, logo: null };
    }
    return offline();
  }
}
