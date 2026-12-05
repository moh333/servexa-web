import { useNavigate } from 'react-router-dom';
import { ClipboardList, Cpu, Home, MoreHorizontal, ShieldAlert } from 'lucide-react';
import { BottomNav, useLocale, type BottomNavItem } from '@servexa/shared';
import { preloadRoute } from './routes';

export type AppNavKey = 'home' | 'visits' | 'devices' | 'warranties' | 'more';

/**
 * The app's five destinations. Home answers "what is my day"; Visits is
 * where every visit, whatever its state, is looked up.
 */
export function AppNav({ active }: { active: AppNavKey | null }) {
  const { t } = useLocale();
  const navigate = useNavigate();

  const items: BottomNavItem[] = [
    { key: 'home', label: t.nav.home, icon: <Home size={24} strokeWidth={1.75} />, path: '/' },
    { key: 'visits', label: t.nav.visits, icon: <ClipboardList size={24} strokeWidth={1.75} />, path: '/visits' },
    { key: 'devices', label: t.nav.devices, icon: <Cpu size={24} strokeWidth={1.75} />, path: '/devices' },
    { key: 'warranties', label: t.nav.warranties, icon: <ShieldAlert size={24} strokeWidth={1.75} />, path: '/warranties' },
    { key: 'more', label: t.nav.more, icon: <MoreHorizontal size={24} strokeWidth={1.75} />, path: '/more' },
  ].map(({ path, ...item }) => ({
    ...item,
    active: item.key === active,
    onSelect: () => {
      // Usually already loaded in the background; if not, start now
      preloadRoute(path);
      navigate(path);
    },
  }));

  return <BottomNav items={items} ariaLabel={t.nav.ariaLabel} />;
}
