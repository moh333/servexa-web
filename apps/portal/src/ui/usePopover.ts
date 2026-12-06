import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

/**
 * Placement and dismissal for anything that floats over the page: rendered
 * at the document root (never inside a table cell or a scrolling panel,
 * which would clip it) and positioned against its trigger.
 *
 * Policy, the same for every popover in the portal:
 * - aligned to the trigger's inline end, so it opens towards the page in
 *   both directions; slides inwards to stay on screen
 * - opens below, flips above when there is not room, and scrolls within
 *   itself only when neither side fits
 * - closes when the page scrolls or resizes: a menu left floating over the
 *   wrong row is worse than one that closes
 * - closes on Escape and on a press outside both the popover and its trigger
 */

export type DismissReason = 'escape' | 'outside' | 'scroll' | 'select' | 'tab';

const GAP = 4;
const EDGE = 8;

interface Placement {
  style: CSSProperties;
  side: 'below' | 'above';
}

interface UsePopoverOptions {
  anchorRef: RefObject<HTMLElement | null>;
  popoverRef: RefObject<HTMLElement | null>;
  onDismiss: (reason: DismissReason) => void;
}

/** Before measuring: in the layer, invisible, so it has a size but no flash. */
const HIDDEN: Placement = {
  style: { position: 'fixed', insetBlockStart: 0, insetInlineStart: 0, visibility: 'hidden' },
  side: 'below',
};

function place(anchor: HTMLElement, popover: HTMLElement): Placement {
  const rect = anchor.getBoundingClientRect();
  const viewportW = document.documentElement.clientWidth;
  const viewportH = document.documentElement.clientHeight;
  const rtl = getComputedStyle(anchor).direction === 'rtl';
  const width = popover.offsetWidth;
  const height = popover.scrollHeight;

  // Inline: end edges aligned, then clamped inside the viewport. Measured
  // from the inline-start side of the viewport, whichever side that is.
  const anchorEndFromStart = rtl ? viewportW - rect.left : rect.right;
  const maxStart = Math.max(EDGE, viewportW - width - EDGE);
  const inlineStart = Math.min(Math.max(EDGE, anchorEndFromStart - width), maxStart);

  // Block: below if it fits, above if that fits, otherwise the roomier side
  const below = viewportH - rect.bottom - GAP - EDGE;
  const above = rect.top - GAP - EDGE;
  const side = height <= below || below >= above ? 'below' : 'above';
  const room = side === 'below' ? below : above;
  const blockSize = Math.min(height, room);
  const top = side === 'below' ? rect.bottom + GAP : rect.top - GAP - blockSize;

  return {
    side,
    style: {
      position: 'fixed',
      insetBlockStart: Math.round(top),
      insetInlineStart: Math.round(inlineStart),
      maxBlockSize: height > room ? Math.floor(room) : undefined,
      overflowY: height > room ? 'auto' : undefined,
    },
  };
}

export function usePopover({ anchorRef, popoverRef, onDismiss }: UsePopoverOptions): Placement {
  const [placement, setPlacement] = useState<Placement>(HIDDEN);

  useLayoutEffect(() => {
    if (anchorRef.current && popoverRef.current) {
      setPlacement(place(anchorRef.current, popoverRef.current));
    }
  }, [anchorRef, popoverRef]);

  const dismiss = useCallback((reason: DismissReason) => onDismiss(reason), [onDismiss]);

  useEffect(() => {
    const inside = (target: EventTarget | null) =>
      target instanceof Node &&
      (popoverRef.current?.contains(target) || anchorRef.current?.contains(target));

    const onPointerDown = (event: PointerEvent) => {
      if (!inside(event.target)) dismiss('outside');
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        dismiss('escape');
      }
    };
    // Scrolling the popover's own list is not scrolling the page
    const onScroll = (event: Event) => {
      if (!(event.target instanceof Node && popoverRef.current?.contains(event.target))) {
        dismiss('scroll');
      }
    };
    const onResize = () => dismiss('scroll');

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [anchorRef, popoverRef, dismiss]);

  return placement;
}
