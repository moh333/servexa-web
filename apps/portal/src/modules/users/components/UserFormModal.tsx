import { useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Calendar,
  Check,
  Copy,
  Hash,
  Mail,
  Phone,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  AvatarEditor,
  Button,
  Input,
  removeUserAvatar,
  uploadUserAvatar,
  Select,
  useLocale,
  type ParsedApiError,
} from '@servexa/shared';
import type { Role } from '../../roles';
import type { StaffUser, StaffUserPayload } from '../types';
import '../users.css';

const KNOWN_USER_FIELDS = new Set([
  'name',
  'email',
  'phone',
  'role',
  'role_id',
  'employee_code',
  'specialization',
  'hired_at',
  'is_active',
]);

export interface UserFormModalProps {
  open: boolean;
  /** From GET /roles, names already in the current locale. */
  roles: readonly Role[];
  initialUser: StaffUser | null;
  saving: boolean;
  apiError: ParsedApiError | null;
  revealedPassword: {
    userName: string;
    password: string;
    mode: 'created' | 'reset';
  } | null;
  onSubmit: (payload: StaffUserPayload) => Promise<void>;
  onClose: () => void;
  onAcknowledgePassword: () => void;
  /** A photo set or removed here takes effect at once, not on save. */
  onAvatarChanged?: (user: StaffUser) => void;
}

export function UserFormModal({
  open,
  roles,
  initialUser,
  saving,
  apiError,
  revealedPassword,
  onSubmit,
  onClose,
  onAcknowledgePassword,
  onAvatarChanged,
}: UserFormModalProps) {
  const { t } = useLocale();
  const titleId = useId();
  const isEdit = Boolean(initialUser);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => initialUser?.avatar_url ?? null);
  const applyAvatar = (updated: StaffUser) => {
    setAvatarUrl(updated.avatar_url ?? null);
    onAvatarChanged?.(updated);
  };

  const [name, setName] = useState<string>(() => initialUser?.name ?? '');
  const [email, setEmail] = useState<string>(() => initialUser?.email ?? '');
  const [phone, setPhone] = useState<string>(() => initialUser?.phone ?? '');
  const [roleId, setRoleId] = useState<number | null>(
    () => initialUser?.role_id ?? null,
  );
  // New users default to the engineer role once the roles have loaded
  const effectiveRoleId =
    roleId ?? roles.find((r) => r.key === 'engineer')?.id ?? roles[0]?.id ?? null;
  const [employeeCode, setEmployeeCode] = useState<string>(
    () => initialUser?.employee_code ?? '',
  );
  const [specialization, setSpecialization] = useState<string>(
    () => initialUser?.specialization ?? '',
  );
  const [hiredAt, setHiredAt] = useState<string>(
    () => initialUser?.hired_at ?? '',
  );
  const [isActive, setIsActive] = useState<boolean>(
    () => initialUser?.is_active ?? true,
  );
  const [copied, setCopied] = useState<boolean>(false);

  if (!open) {
    return null;
  }

  // Confirmation step for one-time generated password (non-dismissible except by explicit button click)
  if (revealedPassword) {
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(revealedPassword.password);
        setCopied(true);
      } catch {
        // Fallback selection if clipboard API is unavailable
      }
    };

    const revealTitle =
      revealedPassword.mode === 'created'
        ? t.portal.users.passwordReveal.createdTitle
        : t.portal.users.passwordReveal.resetTitle;

    return (
      <div className="portal-modal-backdrop" role="presentation">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="portal-modal"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="portal-modal__header">
            <h2 id={titleId} className="portal-modal__title">
              {revealTitle}
            </h2>
          </header>

          <div className="portal-modal__body">
            <div className="portal-password-warning" role="alert">
              <AlertTriangle
                size={20}
                strokeWidth={1.75}
                className="portal-password-warning__icon"
              />
              <p className="portal-password-warning__text">
                {t.portal.users.passwordReveal.warning}
              </p>
            </div>

            <div className="portal-password-box">
              <span className="portal-password-box__label">
                {t.portal.users.passwordReveal.passwordLabel} (
                {revealedPassword.userName})
              </span>
              <div className="portal-password-box__row">
                <code className="portal-password-box__code">
                  {revealedPassword.password}
                </code>
                <Button
                  type="button"
                  variant="secondary"
                  icon={
                    copied ? (
                      <Check size={16} strokeWidth={1.75} />
                    ) : (
                      <Copy size={16} strokeWidth={1.75} />
                    )
                  }
                  onClick={handleCopy}
                >
                  {copied
                    ? t.portal.users.passwordReveal.copied
                    : t.portal.users.passwordReveal.copy}
                </Button>
              </div>
            </div>
          </div>

          <footer className="portal-modal__footer">
            <Button
              size="lg"
              type="button"
              variant="primary"
              fullWidth
              onClick={onAcknowledgePassword}
            >
              {t.portal.users.passwordReveal.acknowledge}
            </Button>
          </footer>
        </div>
      </div>
    );
  }

  const fieldError = (key: string): string | undefined => {
    const list = apiError?.errors?.[key];
    return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
  };

  const unmatchedErrors: string[] = [];
  if (apiError?.errors) {
    for (const [key, messages] of Object.entries(apiError.errors)) {
      if (!KNOWN_USER_FIELDS.has(key) && Array.isArray(messages)) {
        for (const msg of messages) {
          if (msg) {
            unmatchedErrors.push(msg);
          }
        }
      }
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    await onSubmit({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() ? phone.trim() : null,
      role_id: effectiveRoleId ?? 0,
      is_active: isActive,
      employee_code: employeeCode.trim() ? employeeCode.trim() : null,
      specialization: specialization.trim() ? specialization.trim() : null,
      hired_at: hiredAt || null,
    });
  };

  return (
    <div
      className="portal-modal-backdrop"
      onClick={() => {
        if (!saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="portal-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="portal-modal__header">
          <h2 id={titleId} className="portal-modal__title">
            {isEdit ? t.portal.users.editUser : t.portal.users.addUser}
          </h2>
          <Button
            variant="ghost"
            size="md"
            iconOnly
            icon={<X size={18} strokeWidth={1.75} aria-hidden="true" />}
            disabled={saving}
            onClick={onClose}
            aria-label={t.controls.closeSheet}
          />
        </header>

        <form onSubmit={handleSubmit} noValidate className="portal-modal__form">
          <div className="portal-modal__body">
            {initialUser ? (
              <div className="portal-user-form__avatar">
                <AvatarEditor
                  name={initialUser.name}
                  src={avatarUrl}
                  onUpload={async (photo, onProgress) => {
                    applyAvatar(await uploadUserAvatar<StaffUser>(initialUser.id, photo, onProgress));
                  }}
                  onRemove={async () => {
                    applyAvatar(await removeUserAvatar<StaffUser>(initialUser.id));
                  }}
                />
              </div>
            ) : null}
            {apiError?.message || unmatchedErrors.length > 0 ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  {apiError?.message ? <p>{apiError.message}</p> : null}
                  {unmatchedErrors.length > 0 ? (
                    <ul>
                      {unmatchedErrors.map((msg, idx) => (
                        <li key={`${idx}-${msg}`}>{msg}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="portal-modal-grid">
              <Input
                label={t.portal.users.fields.name}
                placeholder={t.portal.users.fields.namePlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                leadingIcon={<UserIcon size={20} strokeWidth={1.75} />}
                error={fieldError('name')}
                disabled={saving}
                required
              />

              <Input
                label={t.portal.users.fields.email}
                type="email"
                placeholder={t.portal.users.fields.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leadingIcon={<Mail size={20} strokeWidth={1.75} />}
                error={fieldError('email')}
                dir="ltr"
                disabled={saving}
                required
              />

              <Input
                label={t.portal.users.fields.phone}
                placeholder={t.portal.users.fields.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leadingIcon={<Phone size={20} strokeWidth={1.75} />}
                error={fieldError('phone')}
                dir="ltr"
                disabled={saving}
              />

              <Select
                label={t.portal.users.fields.role}
                value={effectiveRoleId ?? ''}
                onChange={(e) => setRoleId(Number(e.target.value) || null)}
                leadingIcon={<Shield size={20} strokeWidth={1.75} />}
                error={fieldError('role_id') ?? fieldError('role')}
                disabled={saving || roles.length === 0}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>

              <Input
                label={t.portal.users.fields.employeeCode}
                placeholder={t.portal.users.fields.employeeCodePlaceholder}
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                leadingIcon={<Hash size={20} strokeWidth={1.75} />}
                error={fieldError('employee_code')}
                dir="ltr"
                disabled={saving}
              />

              <Input
                label={t.portal.users.fields.hiredAt}
                type="date"
                value={hiredAt}
                onChange={(e) => setHiredAt(e.target.value)}
                leadingIcon={<Calendar size={20} strokeWidth={1.75} />}
                error={fieldError('hired_at')}
                dir="ltr"
                disabled={saving}
              />
            </div>

            <Input
              label={t.portal.users.fields.specialization}
              placeholder={t.portal.users.fields.specializationPlaceholder}
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              leadingIcon={<Briefcase size={20} strokeWidth={1.75} />}
              error={fieldError('specialization')}
              disabled={saving}
            />

            <label className="portal-checkbox-row">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                disabled={saving}
              />
              <span>{t.portal.users.fields.isActive}</span>
            </label>
          </div>

          <footer className="portal-modal__footer">
            <Button
              size="lg"
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={onClose}
            >
              {t.portal.users.actions.cancel}
            </Button>
            <Button size="lg" type="submit" variant="primary" loading={saving}>
              {saving
                ? t.portal.users.actions.saving
                : t.portal.users.actions.save}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}
