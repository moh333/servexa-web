import { useLocale } from '@servexa/shared';
import { AppHeader } from './AppHeader';
import { AppNav, type AppNavKey } from './AppNav';

export type SkeletonKind = 'home' | 'list' | 'detail' | 'menu';

const ROWS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'] as const;

/**
 * What a screen looks like before its code arrives: the real header and
 * navigation, with placeholders shaped like the content, so the tap answers
 * at once and nothing jumps when the screen takes over.
 */
export function RouteSkeleton({ kind, title, nav }: { kind: SkeletonKind; title: string; nav: AppNavKey | null }) {
  return (
    <div className="app-skeleton-screen">
      <AppHeader title={title} />
      <main className="app-skeleton-body">
        <SkeletonBody kind={kind} />
      </main>
      {nav ? <AppNav active={nav} /> : null}
    </div>
  );
}

/** The placeholders alone, for a screen whose code is here but whose data is not. */
export function SkeletonBody({ kind }: { kind: SkeletonKind }) {
  const { t } = useLocale();
  return (
    <div className="app-skeleton-content" aria-busy="true" aria-label={t.dashboard.loading}>
    {kind === 'home' ? (
      <>
        <span className="ui-skeleton app-skeleton-greeting" />
        <div className="app-skeleton-pair">
          <span className="ui-skeleton app-skeleton-figure" />
          <span className="ui-skeleton app-skeleton-figure" />
        </div>
        <span className="ui-skeleton app-skeleton-strip" />
        <span className="ui-skeleton app-skeleton-hero" />
        <span className="ui-skeleton app-skeleton-card" />
      </>
    ) : kind === 'detail' ? (
      <>
        <span className="ui-skeleton app-skeleton-hero" />
        <span className="ui-skeleton app-skeleton-card" />
        <span className="ui-skeleton app-skeleton-card" />
      </>
    ) : kind === 'menu' ? (
      <span className="ui-skeleton app-skeleton-menu" />
    ) : (
      <>
        <span className="ui-skeleton app-skeleton-search" />
        {ROWS.map((row) => (
          <span key={row} className="ui-skeleton app-skeleton-card" />
        ))}
      </>
    )}
    </div>
  );
}
