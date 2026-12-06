import { useCallback, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { PageBarSlotContext } from './pageBarSlot';
import {
  Building2,
  ChevronDown,
  ClipboardCheck,
  Cpu,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import {
  Avatar,
  BrandMark,
  Button,
  getTenant,
  tenantLogoFrom,
  useAuthContext,
  useLocale,
  useOrganization,
  useRole,
  useTheme,
  type StaffAbility,
} from '@servexa/shared';
import { NotificationsMenu, PushSync } from '../modules/notifications';
import { Menu, MenuItem, MenuSeparator } from '../ui/Menu';
import { useTenantSettings } from '../modules/settings/hooks/useTenantSettings';
import './shell.css';

interface NavItemConfig {
  key: string;
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  /** All of these are required. */
  abilities?: readonly StaffAbility[];
}

export function PortalShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuthContext();
  const { locale, t, toggleLocale } = useLocale();
  const { theme, cycleTheme } = useTheme();
  const { can } = useRole();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [pageBarSlot, setPageBarSlot] = useState<HTMLDivElement | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [userMenuOpen, setUserMenuOpen] = useState<boolean>(false);

  // The company's logo in place of Servexa's. Settings are the fresh source
  // (the settings screen updates them on upload); until they load, the logo
  // cached from the public lookup, so the wordmark does not flash first.
  const tenantSettings = useTenantSettings();
  const { state: organization } = useOrganization(getTenant());
  const brandLogo = tenantSettings
    ? tenantLogoFrom(tenantSettings.logo_url, tenantSettings.logo_dark_url)
    : organization.logo;
  const brandName = tenantSettings?.company_name ?? organization.name ?? undefined;
  const userMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeUserMenu = useCallback(() => setUserMenuOpen(false), []);


  const allNavItems: NavItemConfig[] = [
    {
      key: 'dashboard',
      to: '/',
      end: true,
      label: t.portal.nav.dashboard,
      icon: <LayoutDashboard size={20} strokeWidth={1.75} />,
      abilities: ['view_reports'],
    },
    {
      key: 'customers',
      to: '/customers',
      label: t.portal.nav.customers,
      icon: <Building2 size={20} strokeWidth={1.75} />,
      abilities: ['view_customers'],
    },
    {
      key: 'contracts',
      to: '/contracts',
      label: t.portal.nav.contracts,
      icon: <FileText size={20} strokeWidth={1.75} />,
      abilities: ['view_contracts'],
    },
    {
      key: 'devices',
      to: '/devices',
      label: t.portal.nav.devices,
      icon: <Cpu size={20} strokeWidth={1.75} />,
      abilities: ['view_devices'],
    },
    {
      key: 'visits',
      to: '/visits',
      label: t.portal.nav.visits,
      icon: <ClipboardCheck size={20} strokeWidth={1.75} />,
      abilities: ['view_all_visits'],
    },
    {
      key: 'warranties',
      to: '/warranties',
      label: t.portal.nav.warranties,
      icon: <ShieldAlert size={20} strokeWidth={1.75} />,
      abilities: ['view_reports', 'view_devices'],
    },
    {
      key: 'team',
      to: '/settings/team',
      label: t.portal.nav.team,
      icon: <Users size={20} strokeWidth={1.75} />,
      abilities: ['manage_users'],
    },
    {
      key: 'imports',
      to: '/imports',
      label: t.portal.nav.imports,
      icon: <FileSpreadsheet size={20} strokeWidth={1.75} />,
      abilities: ['manage_customers', 'manage_contracts', 'manage_devices'],
    },
    {
      key: 'settings',
      to: '/settings',
      // Not lit on /settings/team, which has its own item
      end: true,
      label: t.portal.nav.settings,
      icon: <Settings size={20} strokeWidth={1.75} />,
      abilities: ['manage_settings'],
    },
  ];

  const visibleNavItems = allNavItems.filter(
    (item) => (item.abilities ?? []).every((ability) => can(ability)),
  );

  const themeLabel =
    theme === 'light'
      ? t.controls.themeLight
      : theme === 'dark'
        ? t.controls.themeDark
        : t.controls.themeSystem;
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;
  const themeIcon = <ThemeIcon size={18} strokeWidth={1.75} aria-hidden="true" />;

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div
      className={`portal-layout ${collapsed ? 'portal-layout--collapsed' : ''}`.trim()}
    >
      <PushSync />
      {/* Fixed Topbar */}
      <header className="portal-topbar">
        <div className="portal-topbar__start">
          <Button
            variant="ghost"
            iconOnly
            className="portal-topbar__hamburger"
            icon={
              drawerOpen ? (
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <MenuIcon size={20} strokeWidth={1.75} aria-hidden="true" />
              )
            }
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-label={
              drawerOpen ? t.portal.nav.closeMenu : t.portal.nav.openMenu
            }
          />

          <NavLink to="/" className="portal-topbar__logo">
            <BrandMark logo={brandLogo} height={40} fallbackHeight={28} alt={brandName} loading="eager" />
          </NavLink>
        </div>

        <div className="portal-topbar__end">
          <NotificationsMenu />
          <Button
            variant="ghost"
            iconOnly
            icon={themeIcon}
            onClick={cycleTheme}
            aria-label={themeLabel}
            title={themeLabel}
          />
          <Button
            variant="ghost"
            iconOnly
            className="portal-locale-toggle"
            icon={
              <span lang={locale === 'ar' ? 'en' : 'ar'} aria-hidden="true">
                {t.controls.languageTargetShort}
              </span>
            }
            onClick={toggleLocale}
            aria-label={t.controls.languageToggleLabel}
            title={t.controls.languageToggleLabel}
          />

          <div className="portal-user-menu">
            <Button
              ref={userMenuTriggerRef}
              variant="ghost"
              className="portal-user-menu__trigger"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
            >
              <Avatar name={user?.name ?? ''} src={user?.avatar_url} size="sm" />
              <div className="portal-user-menu__text">
                <span className="portal-user-menu__name">{user?.name}</span>
                {user?.role_label ? (
                  <span className="portal-user-menu__role">
                    {user.role_label}
                  </span>
                ) : null}
              </div>
              <ChevronDown
                size={16}
                strokeWidth={1.75}
                className="portal-user-menu__chevron"
                aria-hidden="true"
              />
            </Button>

            {userMenuOpen ? (
              <Menu
                className="portal-user-menu__dropdown"
                label={user?.name}
                anchorRef={userMenuTriggerRef}
                onClose={closeUserMenu}
              >
                <MenuItem
                  icon={<UserIcon size={16} strokeWidth={1.75} />}
                  onSelect={() => {
                    navigate('/profile');
                  }}
                >
                  {t.portal.userMenu.profile}
                </MenuItem>
                <MenuItem
                  icon={<KeyRound size={16} strokeWidth={1.75} />}
                  onSelect={() => {
                    navigate('/profile/password');
                  }}
                >
                  {t.portal.userMenu.changePassword}
                </MenuItem>
                <MenuSeparator />
                {/* Signing out is not destructive: it gets no danger colour */}
                <MenuItem
                  icon={<LogOut size={16} strokeWidth={1.75} />}
                  onSelect={handleSignOut}
                >
                  {t.portal.userMenu.signOut}
                </MenuItem>
              </Menu>
            ) : null}
          </div>
        </div>
      </header>

      {/* Mobile/Tablet Drawer Backdrop (< 960px) */}
      {drawerOpen ? (
        <div
          className="portal-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <div className="portal-body-frame">
        {/* Fixed Sidebar / Responsive Drawer */}
        <aside
          className={`portal-sidebar ${drawerOpen ? 'portal-sidebar--drawer-open' : ''}`.trim()}
          aria-label={t.portal.nav.ariaLabel}
        >
          <nav className="portal-sidebar__nav">
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `portal-sidebar__link ${isActive ? 'portal-sidebar__link--active' : ''}`.trim()
                }
              >
                <span className="portal-sidebar__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="portal-sidebar__label">{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="portal-sidebar__footer">
            <Button
              variant="ghost"
              size="sm"
              fullWidth
              className="portal-sidebar__collapse-btn"
              icon={
                collapsed ? (
                  <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden="true" />
                )
              }
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={
                collapsed
                  ? t.portal.nav.expandSidebar
                  : t.portal.nav.collapseSidebar
              }
              title={
                collapsed
                  ? t.portal.nav.expandSidebar
                  : t.portal.nav.collapseSidebar
              }
            >
              {collapsed
                ? t.portal.nav.expandSidebar
                : t.portal.nav.collapseSidebar}
            </Button>
          </div>
        </aside>

        {/* Scrollable Content Area */}
        {/* Content column: the scrolling <main>, then the page's action bar
            (if any) below it, outside the scroll area */}
        <div className="portal-content-column">
          <PageBarSlotContext.Provider value={pageBarSlot}>
            <main key={location.pathname} className="portal-content">
              <div className="portal-content__inner">{children}</div>
            </main>
          </PageBarSlotContext.Provider>
          <div ref={setPageBarSlot} className="portal-page-bar-slot" />
        </div>
      </div>
    </div>
  );
}
