import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Edit3, Lock, Plus, Trash2 } from 'lucide-react';
import axios from 'axios';
import {
  Button,
  ConfirmDialog,
  DataTable,
  apiError,
  interpolate,
  selectPlural,
  useLocale,
  type DataTableColumn,
  type ParsedApiError,
} from '@servexa/shared';
import { deleteRole, listAbilityGroups } from '../api/roles.api';
import { RoleEditorModal } from '../components/RoleEditorModal';
import { useRoles } from '../hooks/useRoles';
import type { AbilityGroup, Role, RoleInUseBody } from '../types';
import { teamHref } from '../../team/teamTabs';
import '../roles.css';

type Notice =
  | { kind: 'saved' | 'deleted'; name: string }
  | { kind: 'in_use'; message: string; roleId: number };

/** The roles tab of /settings/team: the tenant's roles, their abilities and who holds them. */
export function RolesScreen() {
  const { locale, t } = useLocale();
  const tr = t.portal.roles;
  const { roles, loading, error, refresh } = useRoles();

  const [groups, setGroups] = useState<AbilityGroup[]>([]);
  const [groupsError, setGroupsError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    listAbilityGroups()
      .then((next) => {
        if (active) {
          setGroups(next);
          setGroupsError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setGroupsError(apiError(err, tr.abilitiesLoadFailed).message);
        }
      });
    return () => {
      active = false;
    };
  }, [locale, tr.abilitiesLoadFailed]);

  // undefined: closed; null: creating
  const [editing, setEditing] = useState<Role | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [deletingBusy, setDeletingBusy] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<ParsedApiError | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const confirmDelete = async () => {
    if (!deleting) {
      return;
    }
    setDeletingBusy(true);
    setDeleteError(null);
    try {
      await deleteRole(deleting.id);
      setNotice({ kind: 'deleted', name: deleting.name });
      setDeleting(null);
      refresh();
    } catch (err: unknown) {
      // Held by users: say how many, as the API does, and link to them
      if (axios.isAxiosError<RoleInUseBody>(err) && err.response?.status === 409 && err.response.data) {
        setNotice({
          kind: 'in_use',
          message: err.response.data.message,
          roleId: err.response.data.role_id,
        });
        setDeleting(null);
        refresh();
      } else {
        setDeleteError(apiError(err));
      }
    } finally {
      setDeletingBusy(false);
    }
  };

  const columns: readonly DataTableColumn<Role>[] = [
    {
      key: 'name',
      sortable: false,
      header: tr.columns.name,
      render: (role) => (
        <div className="portal-entity-cell">
          <span className="portal-role-name">
            {role.name}
            <span className={`portal-role-badge${role.is_system ? ' is-system' : ''}`}>
              {role.is_system ? (
                <Lock size={12} strokeWidth={2} aria-hidden="true" />
              ) : null}
              {role.is_system ? tr.systemBadge : tr.customBadge}
            </span>
          </span>
          <span className="portal-entity-cell__code portal-cell-ltr">{role.key}</span>
        </div>
      ),
    },
    {
      key: 'abilities',
      sortable: false,
      header: tr.columns.abilities,
      render: (role) => selectPlural(tr.abilitiesCount, role.abilities.length, locale),
    },
    {
      key: 'access',
      sortable: false,
      header: tr.columns.access,
      render: (role) => (role.can_access_portal ? tr.portalYes : tr.portalNo),
    },
    {
      key: 'users',
      sortable: false,
      header: tr.columns.users,
      render: (role) =>
        role.users_count > 0 ? (
          <Link to={teamHref('users', { role_id: role.id })} className="portal-entity-cell__link">
            {selectPlural(tr.usersCount, role.users_count, locale)}
          </Link>
        ) : (
          <span className="portal-muted-text">
            {selectPlural(tr.usersCount, 0, locale)}
          </span>
        ),
    },
    {
      key: 'actions',
      truncate: false,
      sortable: false,
      align: 'end',
      header: tr.columns.actions,
      render: (role) => (
        <div className="portal-role-actions">
          <Button
            type="button"
            variant="secondary"
            icon={<Edit3 size={16} strokeWidth={1.75} aria-hidden="true" />}
            disabled={groups.length === 0}
            onClick={() => {
              setNotice(null);
              setEditing(role);
            }}
          >
            {tr.edit}
          </Button>
          {role.locked.delete ? null : (
            <Button
              type="button"
              variant="ghost"
              className="portal-role-delete"
              icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
              aria-label={`${tr.delete}: ${role.name}`}
              onClick={() => {
                setNotice(null);
                setDeleteError(null);
                setDeleting(role);
              }}
            >
              {tr.delete}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="portal-roles-screen">
      {/* The roles tab of /settings/team: the page title is the team page's */}
      <div className="portal-team-panel__bar">
        <p className="portal-team-panel__hint">{tr.subtitle}</p>
        <div className="portal-team-panel__actions">
          <Button
            type="button"
            variant="primary"
            icon={<Plus size={18} strokeWidth={1.75} aria-hidden="true" />}
            disabled={groups.length === 0}
            onClick={() => {
              setNotice(null);
              setEditing(null);
            }}
          >
            {tr.add}
          </Button>
        </div>
      </div>

      {notice?.kind === 'in_use' ? (
        <div className="portal-alert portal-alert--error" role="alert">
          <AlertCircle size={20} strokeWidth={1.75} />
          <span>
            {notice.message}{' '}
            <Link to={teamHref('users', { role_id: notice.roleId })}>{tr.inUseLink}</Link>
          </span>
        </div>
      ) : null}
      {notice && notice.kind !== 'in_use' ? (
        <div className="portal-alert portal-alert--success" role="status">
          <CheckCircle2 size={20} strokeWidth={1.75} />
          <span>{interpolate(notice.kind === 'saved' ? tr.saved : tr.deleted, { name: notice.name })}</span>
        </div>
      ) : null}
      {error || groupsError ? (
        <div className="portal-alert portal-alert--error" role="alert">
          <AlertCircle size={20} strokeWidth={1.75} />
          <span>{error ?? groupsError}</span>
        </div>
      ) : null}

      <DataTable columns={columns} rows={roles} rowKey={(role) => role.id} loading={loading} />

      {editing !== undefined ? (
        <RoleEditorModal
          key={editing ? `role-${editing.id}` : 'role-new'}
          role={editing}
          groups={groups}
          onSaved={(saved) => {
            setEditing(undefined);
            setNotice({ kind: 'saved', name: saved.name });
            refresh();
          }}
          onClose={() => setEditing(undefined)}
        />
      ) : null}

      <ConfirmDialog
        tone="danger"
        open={deleting !== null}
        title={tr.confirmDeleteTitle}
        message={interpolate(tr.confirmDeleteMessage, { name: deleting?.name ?? '' })}
        confirmLabel={tr.delete}
        cancelLabel={tr.cancel}
        loading={deletingBusy}
        apiError={deleteError}
        onConfirm={() => void confirmDelete()}
        onClose={() => {
          setDeleting(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
