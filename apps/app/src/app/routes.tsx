import { lazy, useState, type ComponentType } from 'react';
import { matchPath } from 'react-router-dom';
import type { Dictionary } from '@servexa/shared';
import { Today } from '../modules/visits/screens/Today';
import type { AppNavKey } from './AppNav';
import type { SkeletonKind } from './RouteSkeleton';

type Module = { default: ComponentType };

/**
 * A screen in its own chunk. Once its code has arrived (preloaded in the
 * background, or opened before), it renders without suspending; until then
 * React.lazy shows the route's skeleton.
 */
function lazyScreen(load: () => Promise<Module>): { Screen: ComponentType; preload: () => Promise<Module> } {
  let loaded: ComponentType | null = null;
  let pending: Promise<Module> | null = null;
  const preload = () =>
    (pending ??= load().then((module) => {
      loaded = module.default;
      return module;
    }));
  const Lazy = lazy(preload);

  function Screen() {
    // Decided once per mount, so a re-render never swaps one for the other
    const [Ready] = useState<ComponentType | null>(() => loaded);
    return Ready ? <Ready /> : <Lazy />;
  }

  return { Screen, preload };
}

const screen = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazyScreen(() => load().then((module) => ({ default: module[name] })));

export interface AppRoute {
  path: string;
  Screen: ComponentType;
  preload: () => Promise<unknown>;
  /** What the skeleton looks like while the screen's code arrives. */
  skeleton: SkeletonKind;
  title: (t: Dictionary) => string;
  nav: AppNavKey | null;
}

const eager = (Screen: ComponentType) => ({ Screen, preload: () => Promise.resolve() });

export const APP_ROUTES: readonly AppRoute[] = [
  // Home: in the main chunk, since it is where the app opens
  { path: '/', ...eager(Today), skeleton: 'home', title: (t) => t.field.today.title, nav: 'home' },
  // Every visit, whatever its state: looked up here
  { path: '/visits', ...screen(() => import('../modules/visits/screens/VisitsList'), 'VisitsList'), skeleton: 'list', title: (t) => t.field.visits.title, nav: 'visits' },
  // The month's work without dates: from home, and from the notification that assigned it
  { path: '/visits/unscheduled', ...screen(() => import('../modules/visits/screens/UnscheduledVisits'), 'UnscheduledVisits'), skeleton: 'list', title: (t) => t.field.awaiting.title, nav: 'home' },
  { path: '/visits/:id', ...screen(() => import('../modules/visits/screens/VisitScreen'), 'VisitScreen'), skeleton: 'detail', title: (t) => t.field.visit.title, nav: null },
  { path: '/devices', ...screen(() => import('../modules/devices/screens/DevicesList'), 'DevicesList'), skeleton: 'list', title: (t) => t.devices.title, nav: 'devices' },
  { path: '/devices/:id', ...screen(() => import('../modules/devices/screens/DeviceDetail'), 'DeviceDetail'), skeleton: 'detail', title: (t) => t.devices.deviceDetails, nav: 'devices' },
  // Exists only for users who hold schedule_visits; others are sent back
  { path: '/devices/:id/schedule', ...screen(() => import('../modules/visits/screens/ScheduleVisit'), 'ScheduleVisit'), skeleton: 'detail', title: (t) => t.field.schedule.title, nav: 'devices' },
  { path: '/warranties', ...screen(() => import('../modules/warranties/screens/WarrantiesList'), 'WarrantiesList'), skeleton: 'list', title: (t) => t.warranties.title, nav: 'warranties' },
  { path: '/notifications', ...screen(() => import('../modules/notifications/screens/Notifications'), 'Notifications'), skeleton: 'list', title: (t) => t.notifications.title, nav: null },
  { path: '/more', ...screen(() => import('../modules/more/screens/More'), 'More'), skeleton: 'menu', title: (t) => t.more.title, nav: 'more' },
  { path: '/more/notifications', ...screen(() => import('../modules/notifications/screens/NotificationSettings'), 'NotificationSettings'), skeleton: 'menu', title: (t) => t.notifications.settings.title, nav: 'more' },
  { path: '/more/visits', ...screen(() => import('../modules/visits/screens/MyVisits'), 'MyVisits'), skeleton: 'list', title: (t) => t.field.history.title, nav: 'more' },
  { path: '/more/profile', ...screen(() => import('../modules/more/screens/Profile'), 'Profile'), skeleton: 'detail', title: (t) => t.more.profile, nav: 'more' },
  { path: '/more/password', ...screen(() => import('../modules/more/screens/ChangePassword'), 'ChangePassword'), skeleton: 'detail', title: (t) => t.more.changePassword, nav: 'more' },
  { path: '/more/settings', ...screen(() => import('../modules/more/screens/Settings'), 'Settings'), skeleton: 'menu', title: (t) => t.more.settings, nav: 'more' },
  { path: '/more/about', ...screen(() => import('../modules/more/screens/About'), 'About'), skeleton: 'menu', title: (t) => t.more.about, nav: 'more' },
  { path: '/more/privacy', ...screen(() => import('../modules/more/screens/Privacy'), 'Privacy'), skeleton: 'detail', title: (t) => t.more.privacy, nav: 'more' },
];

/** Starts loading the code of the screen at this path, if it is not loaded yet. */
export function preloadRoute(path: string): void {
  const pathname = path.split('?')[0];
  // Most specific first: /visits/unscheduled before /visits/:id
  const route = APP_ROUTES.find((candidate) => candidate.path === pathname)
    ?? APP_ROUTES.find((candidate) => matchPath(candidate.path, pathname));
  void route?.preload().catch(() => {
    // Offline: React.lazy will try again when the screen is opened
  });
}

/** Every screen's code, fetched in the background once the first screen is up. */
export function preloadAllRoutes(): void {
  for (const route of APP_ROUTES) {
    void route.preload().catch(() => {});
  }
}
