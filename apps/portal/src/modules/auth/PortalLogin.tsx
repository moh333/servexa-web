import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  ExternalLink,
  Lock,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  LanguageToggle,
  BrandMark,
  OrganizationName,
  TenantNotFound,
  ThemeToggle,
  apiError,
  clearTenant,
  getTenant,
  subscribeAuthEvents,
  tenantFromHost,
  useAuthContext,
  useLocale,
  useOrganization,
  type ParsedApiError,
} from '@servexa/shared';
import './auth.css';

const KNOWN_LOGIN_FIELDS = new Set(['tenant', 'email', 'password']);

// The engineers' app on this organization's own subdomain, where it opens without a code
const engineerAppUrl = tenantFromHost()
  ? `${window.location.origin}/app/`
  : 'https://servexa.site/app/';

export function PortalLogin() {
  const { user, login, logout } = useAuthContext();
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; portalDenied?: boolean } | null;
  const redirectTo =
    state?.from && state.from !== '/login' ? state.from : '/';

  const { code: hostTenant, state: organization } = useOrganization();
  const [storedTenant, setStoredTenant] = useState<string | null>(() =>
    getTenant(),
  );
  const [editingTenant, setEditingTenant] = useState<boolean>(
    () => !getTenant(),
  );
  const [tenantInput, setTenantInput] = useState<string>(
    () => getTenant() ?? '',
  );
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [serverError, setServerError] = useState<ParsedApiError | null>(null);
  const [portalDenied, setPortalDenied] = useState<boolean>(
    () => Boolean(state?.portalDenied),
  );

  const isUserDenied = Boolean(
    user && (user.can_access_portal === false || user.role === 'engineer'),
  );
  const showPortalDenied =
    portalDenied || Boolean(state?.portalDenied) || isUserDenied;

  useEffect(() => {
    const unsubscribe = subscribeAuthEvents((event) => {
      if (event === 'bad_tenant') {
        setStoredTenant(null);
        setEditingTenant(true);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    if (user.can_access_portal === false || user.role === 'engineer') {
      void logout().finally(() => {
        setPortalDenied(true);
      });
      return;
    }

    navigate(redirectTo, { replace: true });
  }, [user, logout, navigate, redirectTo]);

  const handleClearStoredTenant = () => {
    clearTenant();
    setStoredTenant(null);
    setTenantInput('');
    setEditingTenant(true);
    setServerError(null);
    setPortalDenied(false);
    setHasSubmitted(false);
  };

  // On a tenant's subdomain the hostname is the tenant: no field to type it in
  const activeTenant = (
    hostTenant ?? (editingTenant ? tenantInput : (storedTenant ?? tenantInput))
  ).trim();

  const serverFieldError = (key: string): string | undefined => {
    const list = serverError?.errors?.[key];
    return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
  };

  const tenantFieldError =
    serverFieldError('tenant') ??
    (hasSubmitted && !activeTenant ? t.errors.tenantRequired : undefined);
  const emailFieldError =
    serverFieldError('email') ??
    (hasSubmitted && !email.trim() ? t.errors.emailRequired : undefined);
  const passwordFieldError =
    serverFieldError('password') ??
    (hasSubmitted && !password ? t.errors.passwordRequired : undefined);

  const unmatchedErrors: string[] = [];
  if (serverError?.errors) {
    for (const [key, messages] of Object.entries(serverError.errors)) {
      if (!KNOWN_LOGIN_FIELDS.has(key) && Array.isArray(messages)) {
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
    setHasSubmitted(true);
    setServerError(null);
    setPortalDenied(false);

    if (!activeTenant) {
      setEditingTenant(true);
      return;
    }

    if (!email.trim() || !password) {
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({
        tenant: activeTenant,
        email,
        password,
      });
      setStoredTenant(activeTenant);
      setEditingTenant(false);

      if (
        loggedInUser.can_access_portal === false ||
        loggedInUser.role === 'engineer'
      ) {
        setPortalDenied(true);
        await logout();
        return;
      }

      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setServerError(apiError(err));
      const currentStored = getTenant();
      if (!currentStored) {
        setStoredTenant(null);
        setEditingTenant(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="portal-login-page">
      <header className="portal-login-topbar">
        <ThemeToggle />
        <LanguageToggle />
      </header>

      <main className="portal-login-center">
        <div className="portal-login-container">
          <div className="portal-login-brand">
            {/* The organization's name is just below: the image needs no alt of its own */}
            <BrandMark logo={hostTenant ? organization.logo : null} height={56} loading="eager" />
            {hostTenant ? (
              <OrganizationName state={organization} />
            ) : (
              <p className="portal-login-brand__tagline">{t.brand.tagline}</p>
            )}
          </div>

          {organization.status === 'not_found' ? (
            <TenantNotFound />
          ) : (
            <Card>
              <div className="portal-login-card__header">
                <h1 className="portal-login-card__title">
                  {t.portal.auth.loginTitle}
                </h1>
                <p className="portal-login-card__subtitle">
                  {t.portal.auth.loginSubtitle}
                </p>
              </div>

              {showPortalDenied ? (
                <div className="portal-denied-alert" role="alert">
                  <div className="portal-denied-alert__header">
                    <ShieldAlert
                      size={22}
                      strokeWidth={1.75}
                      className="portal-denied-alert__icon"
                    />
                    <h2 className="portal-denied-alert__title">
                      {t.portal.auth.engineerDeniedTitle}
                    </h2>
                  </div>
                  <p className="portal-denied-alert__body">
                    {t.portal.auth.engineerDeniedMessage}
                  </p>
                  <a
                    href={engineerAppUrl}
                    className="portal-denied-alert__link"
                  >
                    <span>{t.portal.auth.openEngineerApp}</span>
                    <ExternalLink size={16} strokeWidth={1.75} aria-hidden="true" />
                  </a>
                </div>
              ) : null}

              <form
                className="portal-login-form"
                onSubmit={handleSubmit}
                noValidate
              >
                {serverError?.message || unmatchedErrors.length > 0 ? (
                  <div className="portal-login-error" role="alert">
                    <AlertCircle
                      size={20}
                      strokeWidth={1.75}
                      className="portal-login-error__icon"
                    />
                    <div className="portal-login-error__content">
                      {serverError?.message ? (
                        <p className="portal-login-error__title">
                          {serverError.message}
                        </p>
                      ) : null}
                      {unmatchedErrors.length > 0 ? (
                        <ul className="portal-login-error__list">
                          {unmatchedErrors.map((msg, idx) => (
                            <li key={`${idx}-${msg}`}>{msg}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {hostTenant ? null : !editingTenant && storedTenant ? (
                  <div className="portal-tenant-chip">
                    <div className="portal-tenant-chip__info">
                      <span
                        className="portal-tenant-chip__icon"
                        aria-hidden="true"
                      >
                        <Building2 size={18} strokeWidth={1.75} />
                      </span>
                      <span>{t.auth.currentTenantLabel}</span>
                      <span className="portal-tenant-chip__code">
                        {storedTenant}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClearStoredTenant}
                      disabled={submitting}
                    >
                      {t.auth.changeTenant}
                    </Button>
                  </div>
                ) : (
                  <Input
                    label={t.auth.tenantCodeLabel}
                    placeholder={t.auth.tenantCodePlaceholder}
                    helperText={t.auth.tenantCodeHelper}
                    value={tenantInput}
                    onChange={(e) => setTenantInput(e.target.value)}
                    leadingIcon={<Building2 size={20} strokeWidth={1.75} />}
                    error={tenantFieldError}
                    autoComplete="organization"
                    dir="ltr"
                    disabled={submitting}
                  />
                )}

                <Input
                  label={t.auth.emailLabel}
                  type="email"
                  placeholder={t.auth.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  leadingIcon={<Mail size={20} strokeWidth={1.75} />}
                  error={emailFieldError}
                  autoComplete="email"
                  dir="ltr"
                  disabled={submitting}
                />

                <Input
                  label={t.auth.passwordLabel}
                  type="password"
                  placeholder={t.auth.passwordPlaceholder}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  leadingIcon={<Lock size={20} strokeWidth={1.75} />}
                  showPasswordLabel={t.auth.showPassword}
                  hidePasswordLabel={t.auth.hidePassword}
                  error={passwordFieldError}
                  autoComplete="current-password"
                  dir="ltr"
                  disabled={submitting}
                />

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  loading={submitting}
                >
                  {submitting ? t.auth.submittingLogin : t.auth.submitLogin}
                </Button>
              </form>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
