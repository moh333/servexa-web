import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import axios from 'axios';
import { client, type ApiErrorBody, type ApiMeta } from '../lib/client';
import { authEffectOf } from '../lib/authPolicy';
import { forgetPushOnSignOut } from '../notifications/push';
import { resetPushStatus } from '../notifications/usePushStatus';
import {
  clearToken,
  getTenant,
  getToken,
  setTenant,
  setToken,
  subscribeAuthEvents,
} from '../lib/storage';
import { tenantFromHost } from '../lib/tenantHost';
import { memoryClear } from '../lib/memoryCache';

const MIN_SPLASH_DURATION_MS = 600;

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  /** The role's key: a system role (owner, engineer…) or a custom one. */
  role: string;
  role_id?: number;
  role_label: string;
  /** What this user's role may do, read fresh from the API on each /me. */
  abilities?: string[];
  phone: string | null;
  /** Behind authentication; null when the user has no photo (initials are shown). */
  avatar_url?: string | null;
  employee_code?: string | null;
  specialization?: string | null;
  hired_at?: string | null;
  is_active: boolean;
  password_changed_at?: string | null;
  can_access_portal?: boolean;
  can_access_app?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AuthLoginCredentials {
  tenant: string;
  email: string;
  password: string;
}

interface AuthLoginResponse {
  data: {
    token: string;
    user: AuthUser;
  };
  meta?: ApiMeta;
}

interface AuthMeResponse {
  data: AuthUser;
  meta?: ApiMeta;
}

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (credentials: AuthLoginCredentials) => Promise<AuthUser>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  /**
   * The stored session could not be checked (server error, offline). The
   * token is kept: the user is not signed out, only not known yet.
   */
  sessionCheckFailed: boolean;
  retrySessionCheck: () => void;
  /**
   * The user shown is the one remembered from the last successful check,
   * because this one could not reach the server (see rememberUserKey).
   */
  usingRememberedUser: boolean;
}

export interface AuthProviderProps {
  children: ReactNode;
  /**
   * Opt in to working offline: the user from the last successful /me or
   * login is kept under this localStorage key (with the tenant it belongs
   * to) and used when a later check fails without ending the session, such
   * as when the app opens with no signal. Signing out, a 401 or a tenant
   * failure forgets it. The server still checks every request.
   */
  rememberUserKey?: string;
}

interface RememberedUser {
  tenant: string;
  user: AuthUser;
}

function readRememberedUser(key: string | undefined, tenant: string | null): AuthUser | null {
  if (!key || !tenant) {
    return null;
  }
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as RememberedUser) : null;
    return parsed && parsed.tenant === tenant && parsed.user ? parsed.user : null;
  } catch {
    return null;
  }
}

function writeRememberedUser(key: string | undefined, user: AuthUser | null): void {
  if (!key) {
    return;
  }
  try {
    const tenant = getTenant();
    if (user && tenant) {
      localStorage.setItem(key, JSON.stringify({ tenant, user } satisfies RememberedUser));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage full or unavailable: the app still works online
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children, rememberUserKey }: AuthProviderProps) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionCheckFailed, setSessionCheckFailed] = useState<boolean>(false);
  const [sessionCheckTick, setSessionCheckTick] = useState<number>(0);
  const [usingRememberedUser, setUsingRememberedUser] = useState<boolean>(false);

  // A user confirmed by the server: shown, and remembered if opted in
  const acceptUser = useCallback(
    (next: AuthUser | null) => {
      if (!next) {
        // Signed out: nothing fetched for this user may show for the next
        memoryClear();
      }
      setUserState(next);
      setUsingRememberedUser(false);
      writeRememberedUser(rememberUserKey, next);
    },
    [rememberUserKey],
  );

  useEffect(() => {
    const unsubscribe = subscribeAuthEvents((event) => {
      if (event === 'unauthorized' || event === 'bad_tenant') {
        acceptUser(null);
        setSessionCheckFailed(false);
      }
    });

    return unsubscribe;
  }, [acceptUser]);

  // Working from the remembered user: confirm it quietly once back online
  useEffect(() => {
    if (!usingRememberedUser) {
      return;
    }
    const revalidate = () => {
      client
        .get<AuthMeResponse>('/me')
        .then((response) => {
          acceptUser(response.data.data);
          setSessionCheckFailed(false);
        })
        .catch(() => {
          // Still unreachable, or a 401 the client's interceptor handles
        });
    };
    window.addEventListener('online', revalidate);
    return () => window.removeEventListener('online', revalidate);
  }, [usingRememberedUser, acceptUser]);

  useEffect(() => {
    const token = getToken();
    const tenant = getTenant();
    let active = true;

    const minSplashDelay = new Promise<void>((resolve) => {
      window.setTimeout(resolve, MIN_SPLASH_DURATION_MS);
    });

    if (token && !tenant) {
      clearToken();
    }

    const authCheckPromise =
      token && tenant
        ? client
            .get<AuthMeResponse>('/me')
            .then((response) => {
              if (active) {
                acceptUser(response.data.data);
                setSessionCheckFailed(false);
              }
            })
            .catch((err: unknown) => {
              if (!active) {
                return;
              }
              // Only a 401 or a tenant failure ends the session; anything else may pass
              const response = axios.isAxiosError<ApiErrorBody>(err)
                ? err.response
                : undefined;
              const sessionKept = authEffectOf(response?.status, response?.data?.code) === 'none';
              const remembered = sessionKept ? readRememberedUser(rememberUserKey, tenant) : null;
              if (remembered) {
                setUserState(remembered);
                setUsingRememberedUser(true);
              } else {
                acceptUser(null);
              }
              setSessionCheckFailed(sessionKept);
            })
        : Promise.resolve();

    void Promise.all([authCheckPromise, minSplashDelay]).finally(() => {
      if (active) {
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [sessionCheckTick, acceptUser, rememberUserKey]);

  const retrySessionCheck = useCallback(() => {
    setLoading(true);
    setSessionCheckTick((tick) => tick + 1);
  }, []);

  const login = useCallback(
    async ({
      tenant,
      email,
      password,
    }: AuthLoginCredentials): Promise<AuthUser> => {
      // On a tenant's subdomain the hostname decides, whatever was passed
      const cleanTenant = tenantFromHost() ?? tenant.trim();
      setTenant(cleanTenant);

      const response = await client.post<AuthLoginResponse>(
        '/login',
        {
          email: email.trim(),
          password,
        },
        {
          headers: {
            'X-Tenant': cleanTenant,
          },
        },
      );

      const { token, user: loggedInUser } = response.data.data;

      setToken(token, cleanTenant);
      acceptUser(loggedInUser);
      setSessionCheckFailed(false);
      return loggedInUser;
    },
    [acceptUser],
  );

  const logout = useCallback(async () => {
    try {
      // While the token still works: this browser stops getting this user's pushes
      await forgetPushOnSignOut();
      await client.post('/logout');
    } catch {
      // Ignore network/token errors during logout and clear local session
    } finally {
      clearToken();
      resetPushStatus();
      acceptUser(null);
      setSessionCheckFailed(false);
    }
  }, [acceptUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      logout,
      setUser: acceptUser,
      sessionCheckFailed,
      retrySessionCheck,
      usingRememberedUser,
    }),
    [user, loading, login, logout, acceptUser, sessionCheckFailed, retrySessionCheck, usingRememberedUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useAuthContext(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
