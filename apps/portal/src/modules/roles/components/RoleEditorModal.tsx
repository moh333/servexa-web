import { useId, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Lock, X } from 'lucide-react';
import {
  Button,
  Input,
  apiError,
  interpolate,
  useLocale,
  type ParsedApiError,
  type StaffAbility,
} from '@servexa/shared';
import { createRole, updateRole } from '../api/roles.api';
import type { AbilityGroup, Role, RolePayload } from '../types';

export interface RoleEditorModalProps {
  /** null creates a new role. */
  role: Role | null;
  groups: readonly AbilityGroup[];
  onSaved: (role: Role) => void;
  onClose: () => void;
}

/** Abilities held because a checked one needs them, mapped to what needs them. */
function requiredBy(
  checked: ReadonlySet<StaffAbility>,
  groups: readonly AbilityGroup[],
): Map<StaffAbility, StaffAbility[]> {
  const result = new Map<StaffAbility, StaffAbility[]>();
  for (const group of groups) {
    for (const ability of group.abilities) {
      if (!checked.has(ability.key)) {
        continue;
      }
      for (const required of ability.requires) {
        result.set(required, [...(result.get(required) ?? []), ability.key]);
      }
    }
  }
  return result;
}

export function RoleEditorModal({ role, groups, onSaved, onClose }: RoleEditorModalProps) {
  const { t } = useLocale();
  const tr = t.portal.roles;
  const titleId = useId();

  const [nameAr, setNameAr] = useState<string>(role?.name_ar ?? '');
  const [nameEn, setNameEn] = useState<string>(role?.name_en ?? '');
  const [checked, setChecked] = useState<Set<StaffAbility>>(
    () => new Set(role?.abilities ?? []),
  );
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<ParsedApiError | null>(null);

  const abilitiesLocked = role?.locked.abilities ?? false;
  const namesLocked = role?.locked.names ?? false;
  const readOnly = abilitiesLocked && namesLocked;

  const labels = useMemo(() => {
    const map = new Map<StaffAbility, string>();
    for (const group of groups) {
      for (const ability of group.abilities) {
        map.set(ability.key, ability.label);
      }
    }
    return map;
  }, [groups]);

  const needed = useMemo(() => requiredBy(checked, groups), [checked, groups]);

  // What the role will hold once the API adds the requirements
  const effective = useMemo(() => {
    const next = new Set(checked);
    for (const key of needed.keys()) {
      next.add(key);
    }
    return next;
  }, [checked, needed]);

  const opensPortal =
    role?.key !== 'engineer' &&
    groups.some((group) =>
      group.abilities.some((ability) => ability.opens_portal && effective.has(ability.key)),
    );

  const toggle = (key: StaffAbility) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const fieldError = (key: string): string | undefined => {
    const list = error?.errors?.[key];
    return list && list.length > 0 ? list.join(' ') : undefined;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (readOnly) {
      return;
    }
    setSaving(true);
    setError(null);

    const payload: Partial<RolePayload> = {};
    if (!namesLocked) {
      payload.name_ar = nameAr.trim();
      payload.name_en = nameEn.trim();
    }
    if (!abilitiesLocked) {
      payload.abilities = Array.from(effective);
    }

    try {
      const saved = role
        ? await updateRole(role.id, payload)
        : await createRole(payload as RolePayload);
      onSaved(saved);
    } catch (err: unknown) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const fieldErrorKeys = new Set(['name_ar', 'name_en', 'key']);
  const generalMessages = error
    ? Object.entries(error.errors ?? {})
        .filter(([key]) => !fieldErrorKeys.has(key))
        .flatMap(([, messages]) => messages)
    : [];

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
        className="portal-modal portal-modal--lg"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="portal-modal__header">
          <h2 id={titleId} className="portal-modal__title">
            {role ? `${tr.edit}: ${role.name}` : tr.add}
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
            {role?.is_system ? (
              <div className="portal-role-lock" role="note">
                <Lock size={18} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <p>{interpolate(tr.locks.system, { key: role.key })}</p>
                  {role.key === 'owner' ? <p>{tr.locks.owner}</p> : null}
                  {role.key === 'engineer' ? <p>{tr.locks.engineer}</p> : null}
                </div>
              </div>
            ) : null}

            {error && (generalMessages.length > 0 || Object.keys(error.errors ?? {}).length === 0) ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  {generalMessages.length > 0 ? (
                    generalMessages.map((message) => <p key={message}>{message}</p>)
                  ) : (
                    <p>{error.message}</p>
                  )}
                </div>
              </div>
            ) : null}

            <div className="portal-modal-grid">
              <Input
                label={tr.fields.nameAr}
                value={nameAr}
                onChange={(event) => setNameAr(event.target.value)}
                error={fieldError('name_ar')}
                disabled={saving || namesLocked}
                dir="rtl"
                required
              />
              <Input
                label={tr.fields.nameEn}
                helperText={role ? undefined : tr.fields.nameEnHint}
                value={nameEn}
                onChange={(event) => setNameEn(event.target.value)}
                error={fieldError('name_en') ?? fieldError('key')}
                disabled={saving || namesLocked}
                dir="ltr"
                required
              />
            </div>

            <div className="portal-role-groups" aria-label={tr.fields.abilities}>
              {groups.map((group) => (
                <fieldset key={group.key} className="portal-role-group">
                  <legend className="portal-role-group__title">{group.label}</legend>
                  {group.abilities.map((ability) => {
                    const neededBy = needed.get(ability.key);
                    const forced = neededBy !== undefined && !checked.has(ability.key);
                    const isChecked = abilitiesLocked || effective.has(ability.key);
                    return (
                      <label
                        key={ability.key}
                        className={`portal-checkbox-row portal-role-ability${
                          forced || abilitiesLocked ? ' is-locked' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={saving || abilitiesLocked || forced}
                          onChange={() => toggle(ability.key)}
                        />
                        <span className="portal-role-ability__text">
                          <span>{ability.label}</span>
                          {forced ? (
                            <span className="portal-role-ability__hint">
                              {interpolate(tr.requiredBy, {
                                abilities: neededBy
                                  .map((key) => labels.get(key) ?? key)
                                  .join(t.portal.imports.listSeparator),
                              })}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              ))}
            </div>

            <p className="portal-role-preview" aria-live="polite">
              {interpolate(tr.portalPreview, {
                access: opensPortal || role?.key === 'owner' ? tr.portalYes : tr.portalNo,
              })}
            </p>
          </div>

          <footer className="portal-modal__footer">
            <Button size="lg" type="button" variant="ghost" disabled={saving} onClick={onClose}>
              {tr.cancel}
            </Button>
            {readOnly ? null : (
              <Button size="lg" type="submit" variant="primary" loading={saving}>
                {saving ? tr.saving : tr.save}
              </Button>
            )}
          </footer>
        </form>
      </div>
    </div>
  );
}
