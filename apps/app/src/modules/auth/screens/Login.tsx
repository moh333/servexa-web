import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LanguageToggle,
  BrandMark,
  OrganizationName,
  TenantNotFound,
  ThemeToggle,
  useOrganization,
} from '@servexa/shared';
import { useLocale } from '@servexa/shared';
import { LoginForm } from '../components/LoginForm';
import { useAuth } from '../hooks/useAuth';
import '../auth.css';

interface LoginLocationState {
  from?: string;
}

export function Login() {
  const { user } = useAuth();
  const { t } = useLocale();
  const { code: organizationCode, state: organization } = useOrganization();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LoginLocationState | null;
  const redirectTo =
    state?.from && state.from !== '/login' ? state.from : '/';

  useEffect(() => {
    if (user) {
      navigate(redirectTo, { replace: true });
    }
  }, [user, navigate, redirectTo]);

  return (
    <main className="login-screen">
      <div className="login-topbar">
        <ThemeToggle />
        <LanguageToggle />
      </div>

      <div className="login-body">
        <header className="login-brand">
          {/* The organization's name is just below: the image needs no alt of its own */}
          <BrandMark logo={organizationCode ? organization.logo : null} height={64} loading="eager" />
          {organizationCode ? (
            <OrganizationName state={organization} />
          ) : (
            <p className="login-brand__tagline">{t.brand.tagline}</p>
          )}
        </header>

        {organization.status === 'not_found' ? <TenantNotFound /> : <LoginForm />}
      </div>
    </main>
  );
}
