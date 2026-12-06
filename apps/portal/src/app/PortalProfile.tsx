import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  KeyRound,
  Lock,
  Phone,
  User as UserIcon,
} from 'lucide-react';
import {
  buttonClassName,
  AvatarEditor,
  Button,
  Card,
  PushOffLine,
  PushSettings,
  Input,
  apiError,
  client,
  getTenant,
  removeMyAvatar,
  uploadMyAvatar,
  useAuthContext,
  useLocale,
  type AuthUser,
  type ParsedApiError,
} from '@servexa/shared';
import './shell.css';

const KNOWN_PROFILE_FIELDS = new Set(['name', 'phone']);
const KNOWN_PASSWORD_FIELDS = new Set([
  'current_password',
  'password',
  'password_confirmation',
]);

export function PortalProfile() {
  const { user, setUser } = useAuthContext();
  const { t } = useLocale();
  const organizationCode = getTenant();

  const [editing, setEditing] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>(() => user?.name ?? '');
  const [phoneInput, setPhoneInput] = useState<string>(() => user?.phone ?? '');
  const [saving, setSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<ParsedApiError | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  const initialName = user?.name ?? '';
  const initialPhone = user?.phone ?? '';
  const hasChanged =
    nameInput.trim() !== initialName.trim() ||
    phoneInput.trim() !== initialPhone.trim();

  const fieldError = (key: string): string | undefined => {
    const list = formError?.errors?.[key];
    return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
  };

  const unmatchedErrors: string[] = [];
  if (formError?.errors) {
    for (const [key, messages] of Object.entries(formError.errors)) {
      if (!KNOWN_PROFILE_FIELDS.has(key) && Array.isArray(messages)) {
        for (const msg of messages) {
          if (msg) {
            unmatchedErrors.push(msg);
          }
        }
      }
    }
  }

  const hasFieldError =
    Boolean(fieldError('name')) || Boolean(fieldError('phone'));

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!hasChanged || saving) {
      return;
    }

    setSaving(true);
    setFormError(null);
    setSavedSuccess(false);

    try {
      const response = await client.put<{ data: AuthUser }>('/me', {
        name: nameInput.trim(),
        phone: phoneInput.trim() ? phoneInput.trim() : null,
      });
      setUser(response.data.data);
      setEditing(false);
      setSavedSuccess(true);
    } catch (err: unknown) {
      setFormError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="portal-page-narrow">
      <header className="portal-page-header">
        <div>
          <h1 className="portal-page-header__title">{t.more.profile}</h1>
        </div>
        <Link to="/profile/password" className={buttonClassName({ variant: 'secondary' })}>
          <KeyRound size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{t.more.changePassword}</span>
        </Link>
      </header>

      {savedSuccess ? (
        <div className="portal-alert portal-alert--success" role="status">
          <CheckCircle2 size={20} strokeWidth={1.75} />
          <span>{t.more.profileActions.savedSuccess}</span>
        </div>
      ) : null}

      <Card>
        <div className="portal-profile-head">
          <AvatarEditor
            name={(editing ? nameInput : user?.name) ?? ''}
            src={user?.avatar_url}
            onUpload={async (photo, onProgress) => {
              setUser(await uploadMyAvatar(photo, onProgress));
            }}
            onRemove={async () => {
              setUser(await removeMyAvatar());
            }}
          />
          <div className="portal-profile-head__meta">
            <h2 className="portal-profile-head__name">
              {user?.name || t.more.profileFields.notSpecified}
            </h2>
            {user?.role_label ? (
              <span className="portal-profile-head__role">
                {user.role_label}
              </span>
            ) : null}
          </div>
        </div>

        {editing ? (
          <form
            className="portal-form-stack"
            onSubmit={handleSave}
            noValidate
          >
            {(!hasFieldError && formError?.message) ||
            unmatchedErrors.length > 0 ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  {formError?.message ? <p>{formError.message}</p> : null}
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

            <Input
              label={t.more.profileFields.name}
              placeholder={t.more.profileFields.namePlaceholder}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              leadingIcon={<UserIcon size={20} strokeWidth={1.75} />}
              error={fieldError('name')}
              disabled={saving}
              required
            />

            <Input
              label={t.more.profileFields.phone}
              placeholder={t.more.profileFields.phonePlaceholder}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              leadingIcon={<Phone size={20} strokeWidth={1.75} />}
              error={fieldError('phone')}
              dir="ltr"
              disabled={saving}
            />

            <div className="portal-profile-rows">
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.email}
                </span>
                <span className="portal-profile-row__value portal-profile-row__value--ltr">
                  {user?.email || t.more.profileFields.notSpecified}
                </span>
              </div>
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.role}
                </span>
                <span className="portal-profile-row__value">
                  {user?.role_label || t.more.profileFields.notSpecified}
                </span>
              </div>
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.organizationCode}
                </span>
                <span className="portal-profile-row__value portal-profile-row__value--ltr">
                  {organizationCode || t.more.profileFields.notSpecified}
                </span>
              </div>
            </div>

            <p className="portal-profile-note">
              {t.more.profileFields.adminManagedNote}
            </p>

            <div className="portal-form-actions">
              <Button
                type="submit"
                variant="primary"
                loading={saving}
                disabled={saving || !hasChanged}
              >
                {saving
                  ? t.more.profileActions.saving
                  : t.more.profileActions.save}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => {
                  setNameInput(user?.name ?? '');
                  setPhoneInput(user?.phone ?? '');
                  setFormError(null);
                  setEditing(false);
                }}
              >
                {t.more.profileActions.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="portal-profile-rows">
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.name}
                </span>
                <span className="portal-profile-row__value">
                  {user?.name || t.more.profileFields.notSpecified}
                </span>
              </div>
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.phone}
                </span>
                <span className="portal-profile-row__value portal-profile-row__value--ltr">
                  {user?.phone || t.more.profileFields.notSpecified}
                </span>
              </div>
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.email}
                </span>
                <span className="portal-profile-row__value portal-profile-row__value--ltr">
                  {user?.email || t.more.profileFields.notSpecified}
                </span>
              </div>
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.role}
                </span>
                <span className="portal-profile-row__value">
                  {user?.role_label || t.more.profileFields.notSpecified}
                </span>
              </div>
              <div className="portal-profile-row">
                <span className="portal-profile-row__label">
                  {t.more.profileFields.organizationCode}
                </span>
                <span className="portal-profile-row__value portal-profile-row__value--ltr">
                  {organizationCode || t.more.profileFields.notSpecified}
                </span>
              </div>
            </div>

            <p className="portal-profile-note">
              {t.more.profileFields.adminManagedNote}
            </p>

            <div className="portal-form-actions">
              <Button
                type="button"
                variant="primary"
                icon={<Edit3 size={16} strokeWidth={1.75} />}
                onClick={() => {
                  setNameInput(user?.name ?? '');
                  setPhoneInput(user?.phone ?? '');
                  setFormError(null);
                  setSavedSuccess(false);
                  setEditing(true);
                }}
              >
                {t.more.profileActions.edit}
              </Button>
            </div>
          </>
        )}
      </Card>

      <Card>
        <h2 className="portal-profile-section-title">{t.notifications.settings.title}</h2>
        <PushOffLine />
        <p className="portal-profile-note">{t.notifications.settings.description}</p>
        <PushSettings />
      </Card>
    </div>
  );
}

export function PortalChangePassword() {
  const { t } = useLocale();
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [clientConfirmError, setClientConfirmError] = useState<string | null>(
    null,
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [serverError, setServerError] = useState<ParsedApiError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fieldError = (key: string): string | undefined => {
    const list = serverError?.errors?.[key];
    return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
  };

  const currentPasswordError = fieldError('current_password');
  const newPasswordError = fieldError('password');
  const confirmPasswordError =
    clientConfirmError ?? fieldError('password_confirmation');

  const hasFieldError =
    Boolean(currentPasswordError) ||
    Boolean(newPasswordError) ||
    Boolean(confirmPasswordError);

  const unmatchedErrors: string[] = [];
  if (serverError?.errors) {
    for (const [key, messages] of Object.entries(serverError.errors)) {
      if (!KNOWN_PASSWORD_FIELDS.has(key) && Array.isArray(messages)) {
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
    setClientConfirmError(null);
    setServerError(null);

    if (newPassword !== confirmPassword) {
      setClientConfirmError(t.more.passwordFields.mismatchError);
      return;
    }

    setSubmitting(true);
    try {
      const response = await client.put<{ message?: string }>('/me/password', {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setSuccessMessage(response.data.message ?? '');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setServerError(apiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="portal-page-narrow">
      <header className="portal-page-header">
        <h1 className="portal-page-header__title">{t.more.changePassword}</h1>
      </header>

      <Card>
        {successMessage ? (
          <div className="portal-form-stack">
            <div className="portal-alert portal-alert--success" role="status">
              <CheckCircle2 size={20} strokeWidth={1.75} />
              <span>{successMessage}</span>
            </div>
            <Link to="/profile" className={buttonClassName({ variant: 'secondary' })}>
              <span>{t.more.profile}</span>
            </Link>
          </div>
        ) : (
          <form
            className="portal-form-stack"
            onSubmit={handleSubmit}
            noValidate
          >
            {(!hasFieldError && serverError?.message) ||
            unmatchedErrors.length > 0 ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  {serverError?.message ? <p>{serverError.message}</p> : null}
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

            <Input
              label={t.more.passwordFields.currentPassword}
              type="password"
              placeholder={t.more.passwordFields.currentPasswordPlaceholder}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              leadingIcon={<Lock size={20} strokeWidth={1.75} />}
              showPasswordLabel={t.auth.showPassword}
              hidePasswordLabel={t.auth.hidePassword}
              error={currentPasswordError}
              autoComplete="current-password"
              dir="ltr"
              disabled={submitting}
              required
            />

            <Input
              label={t.more.passwordFields.newPassword}
              type="password"
              placeholder={t.more.passwordFields.newPasswordPlaceholder}
              helperText={t.more.passwordFields.newPasswordHelper}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (clientConfirmError) {
                  setClientConfirmError(null);
                }
              }}
              leadingIcon={<Lock size={20} strokeWidth={1.75} />}
              showPasswordLabel={t.auth.showPassword}
              hidePasswordLabel={t.auth.hidePassword}
              error={newPasswordError}
              autoComplete="new-password"
              dir="ltr"
              disabled={submitting}
              required
            />

            <Input
              label={t.more.passwordFields.confirmPassword}
              type="password"
              placeholder={t.more.passwordFields.confirmPasswordPlaceholder}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (clientConfirmError) {
                  setClientConfirmError(null);
                }
              }}
              leadingIcon={<Lock size={20} strokeWidth={1.75} />}
              showPasswordLabel={t.auth.showPassword}
              hidePasswordLabel={t.auth.hidePassword}
              error={confirmPasswordError}
              autoComplete="new-password"
              dir="ltr"
              disabled={submitting}
              required
            />

            <div className="portal-form-actions">
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                disabled={submitting}
              >
                {submitting
                  ? t.more.passwordFields.submitting
                  : t.more.passwordFields.submit}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
