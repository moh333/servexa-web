import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@servexa/shared';

/**
 * Menus are composite widgets, not buttons: their items take role="menuitem"
 * and arrow-key navigation, so they get their own primitive rather than a
 * Button variant. Every menu in the portal (row actions, user menu) uses it.
 */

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
      <Link to={to} role="menuitem" className={className} onClick={onSelect} tabIndex={-1}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" role="menuitem" className={className} onClick={onSelect} tabIndex={-1}>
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
}

/** The popover. Focuses its first item on open; arrows move, Home/End jump. */
export function Menu({ children, label, className = '' }: MenuProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, []);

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
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      className={`portal-menu ${className}`.trim()}
      onKeyDown={handleKeyDown}
    >
      {children}
    </div>
  );
}

interface RowMenuProps {
  open: boolean;
  label: string;
  onToggle: () => void;
  children: ReactNode;
  /** Set on the open menu's wrapper so the screen can detect outside clicks. */
  containerRef?: Ref<HTMLDivElement>;
}

/** The "more actions" control at the end of a table row. */
export function RowMenu({ open, label, onToggle, children, containerRef }: RowMenuProps) {
  return (
    <div ref={containerRef} className="portal-row-menu">
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        icon={<MoreHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={onToggle}
      />
      {open ? <Menu label={label}>{children}</Menu> : null}
    </div>
  );
}
