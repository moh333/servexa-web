import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ClipboardList, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  BottomSheet,
  Button,
  VirtualList,
  selectPlural,
  useCachedQuery,
  useDebounce,
  useForegroundPush,
  useLocale,
  usePagedList,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { AppHeader } from '../../../app/AppHeader';
import { useOwner } from '../../../offline/useOutbox';
import { listVisitCustomers, listVisits } from '../api/visits.api';
import { VisitListRow, VisitListRowSkeleton } from '../components/VisitListRow';
import {
  NO_FILTERS,
  VISITS_PAGE_SIZE,
  VISIT_STATUSES,
  VISIT_TYPES,
  activeFilterCount,
  filtersFromParams,
  filtersToParams,
  visitsQuery,
  type VisitFilters,
} from '../lib/visitFilters';
import type { Visit } from '../types';
import '../visits.css';

const SKELETON_ROWS = ['vs-1', 'vs-2', 'vs-3', 'vs-4', 'vs-5', 'vs-6'] as const;
const visitKey = (visit: Visit) => visit.id;
const renderVisit = (visit: Visit) => <VisitListRow visit={visit} />;

/**
 * Every one of the engineer's visits, whatever its state: where he looks
 * things up. Searched, filtered, ordered (what needs action first) and
 * counted by the server, a page at a time as he scrolls.
 */
export function VisitsList() {
  const { locale, t } = useLocale();
  const tv = t.field.visits;
  const owner = useOwner();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);

  // The search field answers each keystroke; the query follows when typing pauses
  const [searchInput, setSearchInput] = useState<string>(filters.search);
  const search = useDebounce(searchInput, 300);
  useEffect(() => {
    if (search.trim() !== filters.search.trim()) {
      setParams(filtersToParams({ ...filters, search }), { replace: true });
    }
  }, [search, filters, setParams]);

  const query = visitsQuery(filters);
  const key = owner ? `visits|${owner}|${locale}|${JSON.stringify(query)}` : null;
  const list = usePagedList<Visit>(
    key,
    (page) => listVisits({ ...query, page, per_page: VISITS_PAGE_SIZE }),
    tv.loadFailed,
  );
  const { refresh } = list;
  useForegroundPush((push) => {
    if (push.type.startsWith('visit')) {
      refresh();
    }
  });

  const activeCount = activeFilterCount(filters);
  const filtered = activeCount > 0 || filters.search.trim() !== '';
  const apply = useCallback(
    (next: VisitFilters) => {
      setParams(filtersToParams({ ...next, search: searchInput }), { replace: true });
      setSheetOpen(false);
    },
    [setParams, searchInput],
  );
  const clearAll = () => {
    setSearchInput('');
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div className="field-screen">
      <AppHeader title={tv.title} />

      <main className="field-body">
        <div className="field-vsearch">
          <label className="field-vsearch__field">
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="field-visually-hidden">{tv.searchLabel}</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={tv.searchPlaceholder}
              enterKeyHint="search"
              maxLength={255}
            />
            {searchInput ? (
              <button type="button" className="field-vsearch__clear" onClick={() => setSearchInput('')} aria-label={tv.clear}>
                <X size={16} strokeWidth={1.75} />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            className={`field-vsearch__filter${activeCount > 0 ? ' field-vsearch__filter--on' : ''}`}
            onClick={() => setSheetOpen(true)}
            aria-label={activeCount > 0 ? `${tv.filters} · ${selectPlural(tv.activeFilters, activeCount, locale)}` : tv.filters}
          >
            <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{tv.filters}</span>
            {activeCount > 0 ? <span className="field-vsearch__badge">{activeCount}</span> : null}
          </button>
        </div>

        <div className="field-vsummary" aria-live="polite">
          <span>{list.total !== null ? selectPlural(tv.total, list.total, locale) : ' '}</span>
          {filtered ? (
            <button type="button" className="field-link-button" onClick={clearAll}>
              {tv.clear}
            </button>
          ) : null}
        </div>

        {list.loading ? (
          <ul className="field-vlist" aria-busy="true" aria-label={t.dashboard.loading}>
            {SKELETON_ROWS.map((row) => (
              <li key={row}>
                <VisitListRowSkeleton />
              </li>
            ))}
          </ul>
        ) : list.error && list.items.length === 0 ? (
          <div className="field-empty" role="alert">
            <AlertTriangle size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{list.error}</p>
            <Button variant="secondary" onClick={refresh} icon={<RefreshCw size={16} strokeWidth={1.75} />}>
              {t.dashboard.retry}
            </Button>
          </div>
        ) : list.items.length === 0 ? (
          <div className="field-empty">
            <ClipboardList size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{filtered ? tv.noMatchTitle : tv.emptyTitle}</p>
            <p className="field-empty__text">{filtered ? tv.noMatchDescription : tv.emptyDescription}</p>
          </div>
        ) : (
          <>
            <VirtualList
              items={list.items}
              getKey={visitKey}
              renderItem={renderVisit}
              estimatedItemHeight={124}
              className="field-vlist"
              ariaLabel={tv.title}
              onEndReached={list.hasMore ? list.loadMore : undefined}
            />
            {list.loadingMore ? <p className="field-muted field-vlist__more">{tv.loadingMore}</p> : null}
          </>
        )}
      </main>

      {sheetOpen ? <FilterSheet initial={filters} onApply={apply} onClose={() => setSheetOpen(false)} /> : null}

      <AppNav active="visits" />
    </div>
  );
}

function FilterSheet({
  initial,
  onApply,
  onClose,
}: {
  initial: VisitFilters;
  onApply: (filters: VisitFilters) => void;
  onClose: () => void;
}) {
  const { locale, t } = useLocale();
  const tv = t.field.visits;
  const owner = useOwner();
  const [draft, setDraft] = useState<VisitFilters>(initial);
  const customers = useCachedQuery(owner ? `visit-customers|${owner}|${locale}` : null, listVisitCustomers);
  const set = (patch: Partial<VisitFilters>) => setDraft((current) => ({ ...current, ...patch }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onApply(draft);
  };

  return (
    <BottomSheet
      open
      title={tv.filtersTitle}
      closeLabel={t.field.visit.back}
      onClose={onClose}
      footer={
        <div className="field-filter-actions">
          <Button variant="secondary" onClick={() => onApply({ ...NO_FILTERS, search: draft.search })}>
            {tv.clear}
          </Button>
          <Button type="submit" form="visit-filters" variant="primary">
            {tv.apply}
          </Button>
        </div>
      }
    >
      <form id="visit-filters" className="field-filter-form" onSubmit={submit}>
        <label className="field-input">
          <span className="field-input__label">{tv.status}</span>
          <select value={draft.status} onChange={(event) => set({ status: event.target.value as VisitFilters['status'] })}>
            <option value="">{tv.all}</option>
            {VISIT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t.field.state[status]}
              </option>
            ))}
          </select>
        </label>

        <label className="field-input">
          <span className="field-input__label">{tv.type}</span>
          <select value={draft.type} onChange={(event) => set({ type: event.target.value as VisitFilters['type'] })}>
            <option value="">{tv.all}</option>
            {VISIT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.visits.types[type]}
              </option>
            ))}
          </select>
        </label>

        <label className="field-input">
          <span className="field-input__label">{tv.customer}</span>
          <select value={draft.customer} onChange={(event) => set({ customer: event.target.value })}>
            <option value="">{tv.allCustomers}</option>
            {(customers.data ?? []).map((customer) => (
              <option key={customer.id} value={String(customer.id)}>
                {customer.name}
              </option>
            ))}
          </select>
        </label>

        <div className="field-date-filter">
          <label className="field-input">
            <span className="field-input__label">{tv.from}</span>
            <input type="date" value={draft.from} max={draft.to || undefined} onChange={(event) => set({ from: event.target.value })} />
          </label>
          <label className="field-input">
            <span className="field-input__label">{tv.to}</span>
            <input type="date" value={draft.to} min={draft.from || undefined} onChange={(event) => set({ to: event.target.value })} />
          </label>
        </div>
        <p className="field-muted">{tv.dateHint}</p>
      </form>
    </BottomSheet>
  );
}
