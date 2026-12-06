import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Edit3,
  KeyRound,
  Plus,
  Power,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users as UsersIcon,
} from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  Input,
  Select,
  StatusBadge,
  interpolate,
  useAuthContext,
  useDebounce,
  useLocale,
  type DataTableColumn,
  type DataTableSortState,
} from '@servexa/shared';
import { MenuItem, MenuSeparator, RowMenu } from '../../../ui/Menu';
import { UserActionDialog } from '../components/UserActionDialog';
import { UserFormModal } from '../components/UserFormModal';
import { useUserMutations } from '../hooks/useUserMutations';
import { useUsers } from '../hooks/useUsers';
import { useRoles } from '../../roles';
import type { StaffUser, StaffUserPayload } from '../types';
import '../users.css';

type PendingAction =
  | { type: 'activate'; user: StaffUser }
  | { type: 'deactivate'; user: StaffUser }
  | { type: 'reset_password'; user: StaffUser }
  | { type: 'delete'; user: StaffUser };

export function UsersList() {
  const { t } = useLocale();
  const { user: authUser, setUser: setAuthUser } = useAuthContext();

  const [searchInput, setSearchInput] = useState<string>('');
  const [searchParams, setSearchParams] = useSearchParams();
  // ?role_id= arrives from the roles screen ("who holds this role")
  const roleFilter: number | '' = Number(searchParams.get('role_id')) || '';
  const setRoleFilter = (next: number | '') => {
    const params = new URLSearchParams(searchParams);
    if (next) {
      params.set('role_id', String(next));
    } else {
      params.delete('role_id');
    }
    setSearchParams(params, { replace: true });
  };
  const { roles } = useRoles();
  // Arriving with another role to filter by (from the roles tab) starts at the first page
  const [pageRole, setPageRole] = useState<number | ''>(roleFilter);
  const [activeFilter, setActiveFilter] = useState<'true' | 'false' | ''>('');
  const [page, setPage] = useState<number>(1);
  const [sort, setSort] = useState<DataTableSortState | null>(null);

  if (pageRole !== roleFilter) {
    setPageRole(roleFilter);
    setPage(1);
  }

  const debouncedSearch = useDebounce(searchInput, 300);

  const {
    users,
    currentPage,
    lastPage,
    total,
    loading,
    error,
    refresh,
  } = useUsers({
    roleId: roleFilter,
    isActive: activeFilter,
    search: debouncedSearch,
    page,
  });

  const {
    saving,
    acting,
    mutationError,
    clearMutationError,
    create,
    update,
    remove,
    activate,
    deactivate,
    resetPassword,
  } = useUserMutations();

  // Form modal & one-time password reveal state
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [revealedPassword, setRevealedPassword] = useState<{
    userName: string;
    password: string;
    mode: 'created' | 'reset';
  } | null>(null);

  // Row action menu & confirmation dialog state
  const [openMenuUserId, setOpenMenuUserId] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openMenuUserId === null) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        event.target instanceof Node &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setOpenMenuUserId(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuUserId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openMenuUserId]);

  const sortedUsers = useMemo(() => {
    if (!sort) {
      return users;
    }

    const copy = [...users];
    const dirFactor = sort.direction === 'asc' ? 1 : -1;

    copy.sort((a, b) => {
      switch (sort.key) {
        case 'name':
          return a.name.localeCompare(b.name) * dirFactor;
        case 'email':
          return a.email.localeCompare(b.email) * dirFactor;
        case 'role':
          return a.role_label.localeCompare(b.role_label) * dirFactor;
        case 'specialization':
          return (
            (a.specialization ?? '').localeCompare(b.specialization ?? '') *
            dirFactor
          );
        case 'status':
          return (Number(a.is_active) - Number(b.is_active)) * dirFactor;
        default:
          return 0;
      }
    });

    return copy;
  }, [users, sort]);

  const handleOpenCreate = () => {
    clearMutationError();
    setEditingUser(null);
    setRevealedPassword(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (staffUser: StaffUser) => {
    setOpenMenuUserId(null);
    clearMutationError();
    setEditingUser(staffUser);
    setRevealedPassword(null);
    setFormOpen(true);
  };

  const handleSubmitForm = async (payload: StaffUserPayload) => {
    try {
      if (editingUser) {
        await update(editingUser.id, payload);
        setFormOpen(false);
        setEditingUser(null);
        refresh();
      } else {
        const created = await create(payload);
        refresh();
        if (created.generated_password) {
          setRevealedPassword({
            userName: created.name,
            password: created.generated_password,
            mode: 'created',
          });
        } else {
          setFormOpen(false);
        }
      }
    } catch {
      // 422 errors are captured in mutationError and displayed in UserFormModal
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) {
      return;
    }

    try {
      const target = pendingAction.user;
      if (pendingAction.type === 'activate') {
        await activate(target.id);
        setPendingAction(null);
        refresh();
      } else if (pendingAction.type === 'deactivate') {
        await deactivate(target.id);
        setPendingAction(null);
        refresh();
      } else if (pendingAction.type === 'delete') {
        await remove(target.id);
        setPendingAction(null);
        refresh();
      } else if (pendingAction.type === 'reset_password') {
        const updated = await resetPassword(target.id);
        setPendingAction(null);
        refresh();
        if (updated.generated_password) {
          setRevealedPassword({
            userName: updated.name,
            password: updated.generated_password,
            mode: 'reset',
          });
          setFormOpen(true);
        }
      }
    } catch {
      // 422 message (last active owner, self action) stays visible on the dialog via mutationError
    }
  };

  const columns: readonly DataTableColumn<StaffUser>[] = [
    {
      key: 'name',
      header: t.portal.users.columns.name,
      render: (row) => (
        <div className="portal-user-cell portal-user-cell--with-avatar">
          <Avatar name={row.name} src={row.avatar_url} size="sm" />
          <div className="portal-user-cell__text">
            <span className="portal-user-cell__name">{row.name}</span>
            {row.employee_code ? (
              <span className="portal-user-cell__code">{row.employee_code}</span>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      header: t.portal.users.columns.email,
      render: (row) => <span className="portal-cell-ltr">{row.email}</span>,
    },
    {
      key: 'role',
      header: t.portal.users.columns.role,
      render: (row) => (
        <span className="portal-role-pill">{row.role_label}</span>
      ),
    },
    {
      key: 'specialization',
      header: t.portal.users.columns.specialization,
      render: (row) => (
        <span>
          {row.specialization || t.portal.users.fields.notSpecified}
        </span>
      ),
    },
    {
      key: 'status',
      header: t.portal.users.columns.status,
      render: (row) => (
        <StatusBadge
          status={row.is_active ? 'active' : 'retired'}
          label={
            row.is_active
              ? t.portal.users.statusActive
              : t.portal.users.statusInactive
          }
        />
      ),
    },
    {
      key: 'actions',
      truncate: false,
      header: t.portal.users.columns.actions,
      align: 'end',
      width: '88px',
      sortable: false,
      render: (row) => {
        const isOpen = openMenuUserId === row.id;
        return (
          <RowMenu
            open={isOpen}
            label={t.portal.users.actions.menuAria}
            containerRef={isOpen ? menuContainerRef : undefined}
            onToggle={() =>
              setOpenMenuUserId((prev) => (prev === row.id ? null : row.id))
            }
          >
            <MenuItem
              icon={<Edit3 size={16} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => handleOpenEdit(row)}
            >
              {t.portal.users.actions.edit}
            </MenuItem>

            <MenuItem
              icon={<Power size={16} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => {
                setOpenMenuUserId(null);
                clearMutationError();
                setPendingAction({
                  type: row.is_active ? 'deactivate' : 'activate',
                  user: row,
                });
              }}
            >
              {row.is_active
                ? t.portal.users.actions.deactivate
                : t.portal.users.actions.activate}
            </MenuItem>

            <MenuItem
              icon={<KeyRound size={16} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => {
                setOpenMenuUserId(null);
                clearMutationError();
                setPendingAction({
                  type: 'reset_password',
                  user: row,
                });
              }}
            >
              {t.portal.users.actions.resetPassword}
            </MenuItem>

            <MenuSeparator />

            <MenuItem
              tone="danger"
              icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => {
                setOpenMenuUserId(null);
                clearMutationError();
                setPendingAction({
                  type: 'delete',
                  user: row,
                });
              }}
            >
              {t.portal.users.actions.delete}
            </MenuItem>
          </RowMenu>
        );
      },
    },
  ];

  const dialogConfig = pendingAction
    ? pendingAction.type === 'deactivate'
      ? {
          title: t.portal.users.actions.confirmDeactivateTitle,
          message: interpolate(
            t.portal.users.actions.confirmDeactivateMessage,
            { name: pendingAction.user.name },
          ),
          confirmLabel: t.portal.users.actions.confirmDeactivateBtn,
        }
      : pendingAction.type === 'activate'
        ? {
            title: t.portal.users.actions.confirmActivateTitle,
            message: interpolate(
              t.portal.users.actions.confirmActivateMessage,
              { name: pendingAction.user.name },
            ),
            confirmLabel: t.portal.users.actions.confirmActivateBtn,
          }
        : pendingAction.type === 'reset_password'
          ? {
              title: t.portal.users.actions.confirmResetTitle,
              message: interpolate(
                t.portal.users.actions.confirmResetMessage,
                { name: pendingAction.user.name },
              ),
              confirmLabel: t.portal.users.actions.confirmResetBtn,
            }
          : {
              title: t.portal.users.actions.confirmDeleteTitle,
              message: interpolate(
                t.portal.users.actions.confirmDeleteMessage,
                { name: pendingAction.user.name },
              ),
              confirmLabel: t.portal.users.actions.confirmDeleteBtn,
            }
    : null;

  return (
    <div className="portal-users-screen">
      {/* The users tab of /settings/team: the page title is the team page's */}
      <div className="portal-team-panel__bar">
        <p className="portal-team-panel__hint">{t.portal.users.subtitle}</p>

        <div className="portal-team-panel__actions">
          <Button
            type="button"
            variant="primary"
            icon={<Plus size={18} strokeWidth={1.75} />}
            onClick={handleOpenCreate}
          >
            {t.portal.users.addUser}
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <section className="portal-users-toolbar" aria-label={t.portal.users.title}>
        <div className="portal-users-toolbar__search">
          <Input
            type="search"
            placeholder={t.portal.users.searchPlaceholder}
            aria-label={t.portal.users.searchPlaceholder}
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            leadingIcon={<Search size={20} strokeWidth={1.75} />}
          />
        </div>

        <div className="portal-users-toolbar__role">
          <Select
            aria-label={t.portal.users.filterRole}
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(Number(e.target.value) || '');
              setPage(1);
            }}
            leadingIcon={<Shield size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.users.allRoles}</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </div>

        <div
          className="portal-status-toggle"
          role="group"
          aria-label={t.portal.users.filterStatus}
        >
          {(
            [
              { value: '', label: t.portal.users.allStatuses },
              { value: 'true', label: t.portal.users.statusActive },
              { value: 'false', label: t.portal.users.statusInactive },
            ] as const
          ).map((opt) => {
            const isSelected = activeFilter === opt.value;
            return (
              <Button
                key={opt.value || 'all'}
                variant="ghost"
                size="sm"
                pressed={isSelected}
                onClick={() => {
                  setActiveFilter(opt.value);
                  setPage(1);
                }}
              >
                {opt.label}
              </Button>
            );
          })}
        </div>
      </section>

      {error ? (
        <Card className="portal-users-empty" role="alert">
          <span className="portal-users-empty__icon portal-users-empty__icon--danger">
            <AlertTriangle size={24} strokeWidth={1.75} />
          </span>
          <p className="portal-users-empty__title">{error}</p>
          <Button
            type="button"
            variant="secondary"
            icon={<RefreshCw size={16} strokeWidth={1.75} />}
            onClick={refresh}
          >
            {t.dashboard.retry}
          </Button>
        </Card>
      ) : (
        <DataTable
          columns={columns}
          rows={sortedUsers}
          loading={loading}
          sort={sort}
          onSortChange={setSort}
          pagination={{
            currentPage,
            lastPage,
            total,
            onPageChange: setPage,
          }}
          emptyState={
            <div className="portal-users-empty">
              <span className="portal-users-empty__icon" aria-hidden="true">
                <UsersIcon size={24} strokeWidth={1.75} />
              </span>
              <h2 className="portal-users-empty__title">
                {t.portal.users.emptyTitle}
              </h2>
              <p className="portal-users-empty__description">
                {t.portal.users.emptyDescription}
              </p>
            </div>
          }
        />
      )}

      <UserFormModal
        key={
          revealedPassword
            ? `reveal-${revealedPassword.password}`
            : editingUser
              ? `edit-${editingUser.id}`
              : formOpen
                ? 'create-open'
                : 'closed'
        }
        open={formOpen}
        roles={roles}
        initialUser={editingUser}
        saving={saving}
        apiError={formOpen && !revealedPassword ? mutationError : null}
        revealedPassword={revealedPassword}
        onSubmit={handleSubmitForm}
        onClose={() => {
          setFormOpen(false);
          setEditingUser(null);
          clearMutationError();
        }}
        onAvatarChanged={(updated) => {
          refresh();
          // The manager changed their own photo: the topbar shows it at once
          if (authUser && updated.id === authUser.id) {
            setAuthUser({ ...authUser, avatar_url: updated.avatar_url ?? null });
          }
        }}
        onAcknowledgePassword={() => {
          setRevealedPassword(null);
          setFormOpen(false);
          setEditingUser(null);
          clearMutationError();
        }}
      />

      <UserActionDialog
        open={Boolean(pendingAction && dialogConfig)}
        title={dialogConfig?.title ?? ''}
        message={dialogConfig?.message ?? ''}
        confirmLabel={dialogConfig?.confirmLabel ?? ''}
        tone={
          pendingAction?.type === 'deactivate' || pendingAction?.type === 'delete'
            ? 'danger'
            : 'default'
        }
        loading={acting}
        apiError={pendingAction ? mutationError : null}
        onConfirm={handleConfirmPendingAction}
        onClose={() => {
          setPendingAction(null);
          clearMutationError();
        }}
      />
    </div>
  );
}
