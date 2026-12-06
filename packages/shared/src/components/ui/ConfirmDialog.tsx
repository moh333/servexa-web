import { useEffect, useId, useRef } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';
import type { ParsedApiError } from '../../lib/client';
import { Button } from './Button';
import './ui.css';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /**
   * danger: the action deletes, deactivates or reverts. The confirm button
   * is the danger variant and focus starts on Cancel, so Enter never
   * destroys by default.
   */
  tone?: 'default' | 'danger';
  loading?: boolean;
  apiError?: ParsedApiError | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = 'default',
  loading = false,
  apiError = null,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { t } = useLocale();
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const danger = tone === 'danger';

  useEffect(() => {
    if (!open) {
      return;
    }
    (danger ? cancelRef : confirmRef).current?.focus();
  }, [open, danger]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, loading, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="ui-dialog-backdrop"
      onClick={() => {
        if (!loading) {
          onClose();
        }
      }}
    >
      <div
        role={danger ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className={`ui-dialog ui-dialog--sm${danger ? ' ui-dialog--danger' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="ui-dialog__header">
          {danger ? (
            <span className="ui-dialog__tone-icon" aria-hidden="true">
              <AlertTriangle size={20} strokeWidth={1.75} />
            </span>
          ) : null}
          <h2 id={titleId} className="ui-dialog__title">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="md"
            iconOnly
            className="ui-dialog__close"
            icon={<X size={18} strokeWidth={1.75} aria-hidden="true" />}
            disabled={loading}
            onClick={onClose}
            aria-label={t.controls.closeSheet}
          />
        </header>

        <div className="ui-dialog__body">
          {apiError?.message ? (
            <div className="ui-dialog__alert" role="alert">
              <AlertCircle size={20} strokeWidth={1.75} />
              <span>{apiError.message}</span>
            </div>
          ) : null}

          <p id={messageId} className="ui-dialog__message">
            {message}
          </p>
        </div>

        <footer className="ui-dialog__footer">
          <Button
            ref={cancelRef}
            variant={danger ? 'secondary' : 'ghost'}
            size="lg"
            disabled={loading}
            onClick={onClose}
          >
            {cancelLabel ?? t.portal.common.cancel}
          </Button>
          <Button
            ref={confirmRef}
            variant={danger ? 'danger' : 'primary'}
            size="lg"
            loading={loading}
            onClick={onConfirm}
          >
            {loading ? t.portal.common.processing : confirmLabel}
          </Button>
        </footer>
      </div>
    </div>
  );
}
