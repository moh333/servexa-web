import type { ReactNode } from 'react';

interface FilterTileProps {
  /** The figure the tile filters by; a dash while it loads. */
  count: string;
  label: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  pressed: boolean;
  tone?: 'neutral' | 'danger' | 'warning' | 'success';
  title?: string;
  onToggle: () => void;
}

/**
 * A summary figure that is also a filter: pressing it narrows the list
 * below to what it counts. It is a toggle (aria-pressed) carrying data, not
 * an action, so it is its own primitive rather than a Button variant.
 */
export function FilterTile({
  count,
  label,
  hint,
  icon,
  pressed,
  tone = 'neutral',
  title,
  onToggle,
}: FilterTileProps) {
  return (
    <button
      type="button"
      className={`portal-filter-tile portal-filter-tile--${tone}`}
      aria-pressed={pressed}
      title={title}
      onClick={onToggle}
    >
      {icon ? (
        <span className="portal-filter-tile__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="portal-filter-tile__text">
        <span className="portal-filter-tile__label">{label}</span>
        {hint ? <span className="portal-filter-tile__hint">{hint}</span> : null}
      </span>
      <span className="portal-filter-tile__count" data-numeric>
        {count}
      </span>
    </button>
  );
}
