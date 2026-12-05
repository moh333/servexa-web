import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  LogOut,
  Phone,
  User as UserIcon,
} from 'lucide-react';
import { updateProfileRequest } from '../../auth/api/auth.api';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  AvatarEditor,
  Button,
  removeMyAvatar,
  uploadMyAvatar,
  Card,
  Input,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { useLocale } from '@servexa/shared';
import { apiError, type ParsedApiError } from '@servexa/shared';
import { getTenant } from '@servexa/shared';
import '../more.css';
import { AppHeader } from '../../../app/AppHeader';

const KNOWN_PROFILE_FIELDS = new Set(['name', 'phone']);

export function Profile() {
  const { user, logout, setUser } = useAuth();
  const { t } = useLocale();

  const [editing, setEditing] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>(() => user?.name ?? '');
  const [phoneInput, setPhoneInput] = useState<string>(() => user?.phone ?? '');
  const [saving, setSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<ParsedApiError | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  const [confirmingSignOut, setConfirmingSignOut] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);

  const organizationCode = getTenant();

  const initialName = user?.name ?? '';
  const initialPhone = user?.phone ?? '';
  const hasChanged =
    nameInput.trim() !== initialName.trim() ||
    phoneInput.trim() !== initialPhone.trim();

  const handleStartEdit = () => {
    setNameInput(user?.name ?? '');
    setPhoneInput(user?.phone ?? '');
    setFormError(null);
    setSavedSuccess(false);
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setNameInput(user?.name ?? '');
    setPhoneInput(user?.phone ?? '');
    setFormError(null);
    setEditing(false);
  };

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

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!hasChanged || saving) {
      return;
    }

    setSaving(true);
    setFormError(null);
    setSavedSuccess(false);

    try {
      const updatedUser = await updateProfileRequest({
        name: nameInput.trim(),
        phone: phoneInput.trim() ? phoneInput.trim() : null,
      });
      setUser(updatedUser);
      setEditing(false);
      setSavedSuccess(true);
    } catch (err: unknown) {
      setFormError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="more-screen">
      <AppHeader title={t.more.profile} />

      <main className="more-body">
        {savedSuccess ? (
          <div className="more-alert more-alert--success" role="status">
            <CheckCircle2
              size={20}
              strokeWidth={1.75}
              className="more-alert__icon"
            />
            <span>{t.more.profileActions.savedSuccess}</span>
          </div>
        ) : null}

        <Card>
          <div className="profile-header">
            <AvatarEditor
              name={(editing ? nameInput : user?.name) ?? ''}
              src={user?.avatar_url}
              chooser="sheet"
              onUpload={async (photo, onProgress) => {
                setUser(await uploadMyAvatar(photo, onProgress));
              }}
              onRemove={async () => {
                setUser(await removeMyAvatar());
              }}
            />
            <h2 className="profile-header__name">
              {user?.name || t.more.profileFields.notSpecified}
            </h2>
            {user?.role_label ? (
              <span className="profile-header__role">{user.role_label}</span>
            ) : null}
          </div>

          {editing ? (
            <form
              className="profile-edit-form"
              onSubmit={handleSaveProfile}
              noValidate
            >
              {(!hasFieldError && formError?.message) ||
              unmatchedErrors.length > 0 ? (
                <div className="more-alert more-alert--error" role="alert">
                  <AlertCircle
                    size={20}
                    strokeWidth={1.75}
                    className="more-alert__icon"
                  />
                  <div className="more-alert__content">
                    {formError?.message ? <p>{formError.message}</p> : null}
                    {unmatchedErrors.length > 0 ? (
                      <ul className="more-alert__list">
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

              <div className="profile-fields">
                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.email}
                  </span>
                  <span className="profile-field-row__value profile-field-row__value--ltr">
                    {user?.email || t.more.profileFields.notSpecified}
                  </span>
                </div>

                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.role}
                  </span>
                  <span className="profile-field-row__value">
                    {user?.role_label || t.more.profileFields.notSpecified}
                  </span>
                </div>

                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.organizationCode}
                  </span>
                  <span className="profile-field-row__value profile-field-row__value--ltr">
                    {organizationCode || t.more.profileFields.notSpecified}
                  </span>
                </div>
              </div>

              <p className="profile-readonly-note">
                {t.more.profileFields.adminManagedNote}
              </p>

              <div className="profile-edit-actions">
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
                  onClick={handleCancelEdit}
                >
                  {t.more.profileActions.cancel}
                </Button>
              </div>
            </form>
          ) : (
            <>
              <div className="profile-fields">
                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.name}
                  </span>
                  <span className="profile-field-row__value">
                    {user?.name || t.more.profileFields.notSpecified}
                  </span>
                </div>

                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.phone}
                  </span>
                  <span className="profile-field-row__value profile-field-row__value--ltr">
                    {user?.phone || t.more.profileFields.notSpecified}
                  </span>
                </div>

                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.email}
                  </span>
                  <span className="profile-field-row__value profile-field-row__value--ltr">
                    {user?.email || t.more.profileFields.notSpecified}
                  </span>
                </div>

                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.role}
                  </span>
                  <span className="profile-field-row__value">
                    {user?.role_label || t.more.profileFields.notSpecified}
                  </span>
                </div>

                <div className="profile-field-row">
                  <span className="profile-field-row__label">
                    {t.more.profileFields.organizationCode}
                  </span>
                  <span className="profile-field-row__value profile-field-row__value--ltr">
                    {organizationCode || t.more.profileFields.notSpecified}
                  </span>
                </div>
              </div>

              <p className="profile-readonly-note">
                {t.more.profileFields.adminManagedNote}
              </p>

              <div style={{ marginBlockStart: 'var(--space-4)' }}>
                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  icon={<Edit3 size={16} strokeWidth={1.75} />}
                  onClick={handleStartEdit}
                >
                  {t.more.profileActions.edit}
                </Button>
              </div>
            </>
          )}
        </Card>

        {confirmingSignOut ? (
          <div className="more-confirm-box" role="alertdialog">
            <h3 className="more-confirm-box__title">
              {t.more.signOutConfirmTitle}
            </h3>
            <p className="more-confirm-box__message">
              {t.more.signOutConfirmMessage}
            </p>
            <div className="more-confirm-box__actions">
              <Button
                variant="primary"
                loading={signingOut}
                onClick={handleConfirmSignOut}
              >
                {signingOut
                  ? t.more.signingOut
                  : t.more.signOutConfirmButton}
              </Button>
              <Button
                variant="secondary"
                disabled={signingOut}
                onClick={() => setConfirmingSignOut(false)}
              >
                {t.more.cancel}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="secondary"
            fullWidth
            icon={<LogOut size={16} strokeWidth={1.75} />}
            onClick={() => setConfirmingSignOut(true)}
          >
            {t.more.signOut}
          </Button>
        )}
      </main>

      <AppNav active="more" />
    </div>
  );
}
