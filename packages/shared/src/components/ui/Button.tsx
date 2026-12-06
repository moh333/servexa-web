import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Spinner } from './Spinner';
import './ui.css';

/**
 * Chosen by what the action does, not where it sits:
 * - primary: the single main action of a screen or dialog, one per view
 * - secondary: supporting actions beside the primary
 * - ghost: tertiary, toolbar and cancel
 * - danger: delete, deactivate, revert; always behind a confirmation step
 *   and never a dialog's default focus
 * - success: completing something (not saving)
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

/** sm 32px (36px hit area), md 36px, lg 44px: dialogs that may meet a tablet. */
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonBaseProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  /** A toggle: renders aria-pressed and the selected style. */
  pressed?: boolean;
  icon?: ReactNode;
}

interface LabelledButtonProps extends ButtonBaseProps {
  iconOnly?: false;
  children: ReactNode;
}

/** An icon with no visible text must carry its name for assistive technology. */
interface IconOnlyButtonProps extends ButtonBaseProps {
  iconOnly: true;
  icon: ReactNode;
  'aria-label': string;
  children?: never;
}

export type ButtonProps = LabelledButtonProps | IconOnlyButtonProps;

interface ButtonClassOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  fullWidth?: boolean;
  className?: string;
}

/** The class list a Button renders, for a link that must look like one. */
// oxlint-disable-next-line react/only-export-components
export function buttonClassName({
  variant = 'primary',
  size = 'md',
  iconOnly = false,
  fullWidth = false,
  className = '',
}: ButtonClassOptions = {}): string {
  return [
    'ui-button',
    `ui-button--${variant}`,
    `ui-button--${size}`,
    iconOnly ? 'ui-button--icon-only' : '',
    fullWidth ? 'ui-button--full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    pressed,
    icon,
    iconOnly = false,
    disabled,
    className = '',
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  const classes = buttonClassName({
    variant,
    size,
    iconOnly,
    fullWidth,
    className: [loading ? 'ui-button--loading' : '', className].filter(Boolean).join(' '),
  });

  // Completion reads as completion: a check unless the caller chose an icon
  const leading =
    icon ?? (variant === 'success' ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : null);

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-pressed={pressed}
      {...rest}
    >
      {loading ? <Spinner size="sm" /> : leading}
      {iconOnly ? null : <span className="ui-button__label">{children}</span>}
    </button>
  );
});
