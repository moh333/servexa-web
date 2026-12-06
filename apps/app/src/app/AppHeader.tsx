import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandMark, Button, getTenant, useLocale, useOrganization } from '@servexa/shared';
import { HeaderBell } from '../modules/notifications/components/HeaderBell';
import { isTopLevel, parentPath } from './headerNav';
import './appHeader.css';

/**
 * The one header every screen renders: the logo (or, below the top level, a
 * back button), the bell, and the title on its own line. Always the same
 * height (--header-height); tabs and filters go in the content beneath it,
 * and settings such as language and theme live in More.
 */
export function AppHeader({ title }: { title: string }) {
  const { dir, t } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  // The signed-in organization's logo, cached and looked up once per session
  const { state: organization } = useOrganization(getTenant());

  const goBack = () => {
    // Opened directly (a notification, a link): there is nothing in the app to go back to
    if (location.key === 'default') {
      navigate(parentPath(location.pathname), { replace: true });
      return;
    }
    navigate(-1);
  };

  return (
    <header className="app-header">
      <div className="app-header__row">
        {isTopLevel(location.pathname) ? (
          <BrandMark logo={organization.logo} height={28} alt={organization.name ?? undefined} />
        ) : (
          <Button variant="ghost" className="app-header__back" onClick={goBack} icon={<BackIcon size={16} strokeWidth={1.75} />}>
            {t.more.back}
          </Button>
        )}
        <HeaderBell />
      </div>
      <h1 className="app-header__title" title={title}>
        {title}
      </h1>
    </header>
  );
}
