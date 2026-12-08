import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, CalendarPlus, Columns3, FileStack, List } from 'lucide-react';
import { Tabs, useLocale, useRole, type TabItem } from '@servexa/shared';

type VisitsSection = 'list' | 'requests' | 'board' | 'calendar' | 'schedule';

const SECTION_PATHS: Record<VisitsSection, string> = {
  list: '/visits',
  requests: '/visits/requests',
  board: '/visits/board',
  calendar: '/visits/calendar',
  schedule: '/visits/schedule',
};

/** Switches between the visit screens; each one is its own route. */
export function VisitsNav() {
  const { t } = useLocale();
  const { can } = useRole();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const tabs = t.portal.visits.tabs;

  const items: TabItem<VisitsSection>[] = [
    { key: 'list', label: tabs.list, icon: <List size={16} strokeWidth={1.75} /> },
    {
      key: 'requests',
      label: t.serviceRequests.tab,
      icon: <FileStack size={16} strokeWidth={1.75} />,
    },
    { key: 'board', label: tabs.board, icon: <Columns3 size={16} strokeWidth={1.75} /> },
    {
      key: 'calendar',
      label: tabs.calendar,
      icon: <CalendarDays size={16} strokeWidth={1.75} />,
    },
  ];
  if (can('schedule_visits')) {
    items.push({
      key: 'schedule',
      label: tabs.schedule,
      icon: <CalendarPlus size={16} strokeWidth={1.75} />,
    });
  }

  const activeKey =
    (Object.entries(SECTION_PATHS).find(
      ([key, path]) => key !== 'list' && pathname.startsWith(path),
    )?.[0] as VisitsSection | undefined) ?? 'list';

  return (
    <Tabs
      items={items}
      activeKey={activeKey}
      onChange={(key) => navigate(SECTION_PATHS[key])}
      ariaLabel={tabs.ariaLabel}
    />
  );
}
