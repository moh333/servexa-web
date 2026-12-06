/**
 * Placeholders in the shape of the loaded page (verdict line, attention
 * band, board), so nothing jumps when the figures arrive.
 */
export function DashboardSkeleton() {
  return (
    <div className="portal-dash-skeleton" aria-hidden="true">
      <div className="portal-today">
        <div className="portal-today__lead">
          <span className="ui-skeleton" style={{ inlineSize: '4rem', blockSize: '0.875rem' }} />
          <span className="ui-skeleton" style={{ inlineSize: '16rem', blockSize: '2rem' }} />
          <span className="ui-skeleton" style={{ inlineSize: '20rem', blockSize: '0.875rem' }} />
        </div>
        <div className="portal-today__day">
          <span className="ui-skeleton" style={{ inlineSize: '100%', blockSize: '0.625rem' }} />
        </div>
      </div>
      <div className="portal-attention">
        <span className="ui-skeleton" style={{ inlineSize: '10rem', blockSize: '1.25rem' }} />
        <span className="ui-skeleton" style={{ inlineSize: '100%', blockSize: '14rem' }} />
      </div>
    </div>
  );
}
