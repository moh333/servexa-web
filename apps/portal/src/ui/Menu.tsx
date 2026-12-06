import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@servexa/shared';
import { usePopover, type DismissReason } from './usePopover';

/**
 * Menus are composite widgets, not buttons: their items take role="menuitem"
 * and arrow-key navigation, so they get their own primitive rather than a
 * Button variant. Every menu in the portal (row actions, user menu) uses it.
 *
 * The menu is rendered at the document root and placed against its trigger
 * (usePopover): inside a table cell it would be clipped by the cell's
 * truncation and the table's scroll container.
 */

/** Lets an item close its menu once it has done its work. */
const MenuCloseContext = createContext<(reason: DismissReason) => void>(() => {});

interface MenuItemBaseProps {
  icon?: ReactNode;
  children: ReactNode;
  /** danger: the item opens a destructive confirmation. */
  tone?: 'default' | 'danger';
}

interface MenuButtonItemProps extends MenuItemBaseProps {
  onSelect: () => void;
  to?: never;
}

interface MenuLinkItemProps extends MenuItemBaseProps {
  to: string;
  onSelect?: () => void;
}

export type MenuItemProps = MenuButtonItemProps | MenuLinkItemProps;

export function MenuItem({ icon, children, tone = 'default', onSelect, to }: MenuItemProps) {
  const close = useContext(MenuCloseContext);
  const select = () => {
    onSelect?.();
    close('select');
  };
  const className = `portal-menu__item${tone === 'danger' ? ' portal-menu__item--danger' : ''}`;
  const content = (
    <>
      {icon ? (
        <span className="portal-menu__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="portal-menu__label">{children}</span>
    </>
  );

  if (to !== undefined) {
    return (
      <Link to={to} role="menuitem" className={className} onClick={select} tabIndex={-1}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" role="menuitem" className={className} onClick={select} tabIndex={-1}>
      {content}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="portal-menu__separator" role="separator" />;
}

interface MenuProps {
  children: ReactNode;
  label?: string;
  className?: string;
  /** The control that opened the menu: placement is measured from it. */
  anchorRef: RefObject<HTMLElement | null>;
  /** Called once, however the menu is dismissed. */
  onClose: (reason: DismissReason) => void;
}

/**
 * The popover. Focuses its first item on open; arrows move, Home/End jump.
 * Escape, choosing an item and Tab hand focus back to the trigger; a press
 * elsewhere or a page scroll closes it and leaves focus where it went.
 */
export function Menu({ children, label, className = '', anchorRef, onClose }: MenuProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  const close = useCallback(
    (reason: DismissReason) => {
      if (reason === 'escape' || reason === 'select' || reason === 'tab') {
        anchorRef.current?.focus();
      }
      onClose(reason);
    },
    [anchorRef, onClose],
  );

  const placement = usePopover({ anchorRef, popoverRef: ref, onDismiss: close });
  const placed = placement.style.visibility !== 'hidden';

  useEffect(() => {
    if (placed) {
      ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    }
  }, [placed]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const move = (next: number) => {
      event.preventDefault();
      items[(next + items.length) % items.length]?.focus();
    };
    if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(items.length - 1);
    // Focus goes back to the trigger first, so Tab continues from there
    else if (event.key === 'Tab') close('tab');
  };

  return createPortal(
    <MenuCloseContext.Provider value={close}>
      <div
        ref={ref}
        role="menu"
        aria-label={label}
        className={`portal-menu ${className}`.trim()}
        data-side={placement.side}
        style={placement.style}
        onKeyDown={handleKeyDown}
      >
        {children}
      </div>
    </MenuCloseContext.Provider>,
    document.body,
  );
}

interface RowMenuProps {
  label: string;
  children: ReactNode;
}

/** The "more actions" control at the end of a table row. Owns its open state. */
export function RowMenu({ label, children }: RowMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <div className="portal-row-menu">
      <Button
        ref={triggerRef}
        variant="ghost"
        size="sm"
        iconOnly
        icon={<MoreHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((previous) => !previous)}
      />
      {open ? (
        <Menu label={label} anchorRef={triggerRef} onClose={handleClose}>
          {children}
        </Menu>
      ) : null}
    </div>
  );
}
