import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './ui.css';

export interface VirtualListProps<T> {
  items: readonly T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T, index: number) => ReactNode;
  /** A first guess at one row's height plus the gap after it, in px. */
  estimatedItemHeight: number;
  className?: string;
  itemClassName?: string;
  /** Rows are windowed above this many; below it every row is rendered. */
  threshold?: number;
  /** Rows rendered beyond each edge of the visible area. */
  overscan?: number;
  /** Called when the end of the list nears: load the next page. */
  onEndReached?: () => void;
  ariaLabel?: string;
}

interface Range {
  start: number;
  end: number;
}

function scrollParent(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement ?? null; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') {
      return node;
    }
  }
  return null;
}

/**
 * A list of same-height rows that renders only those near the visible area
 * once it is long, with padding standing in for the rest, so scrolling a
 * few hundred rows costs what scrolling twenty does. Row pitch is measured
 * from the rendered rows, gap included.
 */
export function VirtualList<T>({
  items,
  getKey,
  renderItem,
  estimatedItemHeight,
  className = '',
  itemClassName,
  threshold = 100,
  overscan = 8,
  onEndReached,
  ariaLabel,
}: VirtualListProps<T>) {
  const listRef = useRef<HTMLUListElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [pitch, setPitch] = useState<number>(estimatedItemHeight);
  const windowed = items.length > threshold;
  const [range, setRange] = useState<Range>({ start: 0, end: Math.min(items.length, threshold) });

  const update = useCallback(() => {
    const list = listRef.current;
    const scroller = scrollParent(list);
    if (!list || !scroller) {
      return;
    }
    const listTop = list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    const viewTop = scroller.scrollTop - listTop;
    const start = Math.max(0, Math.floor(viewTop / pitch) - overscan);
    const end = Math.min(items.length, Math.ceil((viewTop + scroller.clientHeight) / pitch) + overscan);
    setRange((current) => (current.start === start && current.end === end ? current : { start, end }));
  }, [items.length, pitch, overscan]);

  // Follow the scroll, a frame at a time
  useEffect(() => {
    if (!windowed) {
      return;
    }
    const scroller = scrollParent(listRef.current);
    if (!scroller) {
      return;
    }
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [windowed, update]);

  // The real pitch, from two rendered rows' tops (the gap included)
  useLayoutEffect(() => {
    const rows = listRef.current?.children;
    if (!rows || rows.length < 2) {
      return;
    }
    const measured = (rows[1] as HTMLElement).offsetTop - (rows[0] as HTMLElement).offsetTop;
    if (measured > 0 && Math.abs(measured - pitch) > 0.5) {
      setPitch(measured);
    }
  }, [items, range, pitch]);

  // The next page, before the end is reached
  useEffect(() => {
    const end = endRef.current;
    if (!end || !onEndReached) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onEndReached();
        }
      },
      { root: scrollParent(end), rootMargin: '0px 0px 600px 0px' },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [onEndReached, items.length]);

  const start = windowed ? Math.min(range.start, items.length) : 0;
  const end = windowed ? Math.min(Math.max(range.end, start), items.length) : items.length;

  return (
    <>
      <ul
        ref={listRef}
        className={`ui-virtual-list ${className}`.trim()}
        aria-label={ariaLabel}
        style={windowed ? { paddingBlockStart: start * pitch, paddingBlockEnd: (items.length - end) * pitch } : undefined}
      >
        {items.slice(start, end).map((item, offset) => (
          <li key={getKey(item)} className={itemClassName}>
            {renderItem(item, start + offset)}
          </li>
        ))}
      </ul>
      <div ref={endRef} className="ui-virtual-list__end" aria-hidden="true" />
    </>
  );
}
