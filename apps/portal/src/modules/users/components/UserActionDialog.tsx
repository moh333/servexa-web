import { ConfirmDialog, type ParsedApiError } from '@servexa/shared';

export interface UserActionDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** danger for deactivate and delete: danger button, focus on Cancel. */
  tone?: 'default' | 'danger';
  loading: boolean;
  apiError: ParsedApiError | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** A confirmation for an action on a user account. */
export function UserActionDialog({ tone = 'default', ...props }: UserActionDialogProps) {
  return <ConfirmDialog tone={tone} {...props} />;
}
