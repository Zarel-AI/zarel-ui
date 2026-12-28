// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Compound provider that orchestrates table state (filters, sort, pagination)
// and the SDK list-fetch via react-query. Drop-in <EntityTable> wraps this
// provider with a default layout. Mirrors M2's <EntityFormProvider> auto-mount
// + react-query pattern.

import { useCallback, useContext, useMemo, useState } from 'react';
import type { FilterValue, RecordData, SortSpec } from '@zarel-ai/sdk';
import { EntityContext } from '../context/entity-context.js';
import { EntityProvider } from '../context/entity-provider.js';
import { useUrlSync, type UrlSyncMode } from '../url-sync/use-url-sync.js';
import { sameOrder } from '../sort/derive-next-sort.js';
import { useEntityRecords } from './use-entity-records.js';
import { deriveListParams } from './derive-list-params.js';
import { EntityTableContext } from './entity-table-context.js';
import type { UseEntityTableReturn } from './entity-table-context.js';

export interface EntityTableProviderProps {
    entity: string;
    /** Initial filter state. Subsequent updates flow through `setFilters` from useEntityTable. */
    defaultFilters?: Record<string, FilterValue>;
    /**
     * Initial sort state. Defaults to `[]`: no `sort` is sent, so the server orders the list by the
     * entity's declared `default_sort` — or by its own fallback when it declares none — and the
     * table shows the declared order as the one it received.
     */
    defaultSort?: SortSpec[];
    /** Initial 1-indexed page number. Defaults to 1. */
    defaultPage?: number;
    /** Initial page size. Defaults to 20; clamped to [1, 200]. */
    defaultPageSize?: number;
    /**
     * Opt-in URL state sync. `false`/undefined (default) → no URL writes.
     * `true` → mirror filters/sort/page/pageSize via `history.replaceState`.
     * `string` → namespace prefix (e.g., `urlSync="tasks"` → `tasks_filters`).
     */
    urlSync?: UrlSyncMode;
    children: React.ReactNode;
}

const DEFAULT_PAGE_SIZE = 20;
const MIN_PAGE_SIZE = 1;
const MAX_PAGE_SIZE = 200;

function clampPageSize(value: number): number {
    if (!Number.isFinite(value) || value <= 0) {
        if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
            // eslint-disable-next-line no-console
            console.warn(`[@zarel-ai/react] pageSize ${value} out of range; clamped to ${DEFAULT_PAGE_SIZE}.`);
        }
        return DEFAULT_PAGE_SIZE;
    }
    if (value < MIN_PAGE_SIZE || value > MAX_PAGE_SIZE) {
        if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
            // eslint-disable-next-line no-console
            console.warn(`[@zarel-ai/react] pageSize ${value} out of range [${MIN_PAGE_SIZE}, ${MAX_PAGE_SIZE}]; clamped.`);
        }
        return Math.max(MIN_PAGE_SIZE, Math.min(MAX_PAGE_SIZE, value));
    }
    return value;
}

// One frozen empty order, so a table whose entity declares none keeps the same array across renders.
const NO_DECLARED_SORT: ReadonlyArray<SortSpec> = Object.freeze([]);

function EntityTableProviderInner(props: EntityTableProviderProps): React.JSX.Element {
    const [filters, setFiltersState] = useState<Record<string, FilterValue>>(
        props.defaultFilters ?? {},
    );
    // The seed names NO order unless the caller does. It used to send `created_at desc` by
    // name, a second copy of the server's fallback, and a named order replaces the entity's
    // declared `default_sort` outright, so no UI list ever reached the declaration.
    const [sort, setSortState] = useState<SortSpec[]>(props.defaultSort ?? []);
    // What the table SHOWS: the order it asked for, else the one the server applies when asked for
    // none. Never sent — `params` below reads `sort` alone — so the server stays the one place the
    // declared order is applied, and clearing a column's sort goes back to it.
    const declaredSort = useContext(EntityContext)?.declaredSort ?? NO_DECLARED_SORT;
    const shownSort = useMemo<SortSpec[]>(
        () => (sort.length > 0 ? sort : [...declaredSort]),
        [sort, declaredSort],
    );
    const [page, setPageState] = useState<number>(Math.max(1, props.defaultPage ?? 1));
    const [pageSize, setPageSizeState] = useState<number>(
        clampPageSize(props.defaultPageSize ?? DEFAULT_PAGE_SIZE),
    );

    const params = useMemo(
        () => deriveListParams({ filters, sort, page, pageSize }),
        [filters, sort, page, pageSize],
    );

    const query = useEntityRecords(props.entity, params);

    // URL "defaults" are the zero state — when filters/sort/page/pageSize
    // match these, the URL params are stripped (clean URLs). User-supplied
    // `defaultFilters` / `defaultSort` SEED the initial state but do NOT
    // suppress URL writes — otherwise a reload of "/" would silently restore
    // the user-supplied defaults instead of preserving the URL state.
    const defaultsForUrl = useMemo(() => ({
        filters: {} as Record<string, FilterValue>,
        sort: [] as SortSpec[],
        page: 1,
        pageSize: clampPageSize(props.defaultPageSize ?? DEFAULT_PAGE_SIZE),
    }), [props.defaultPageSize]);

    const setStateFromUrl = useCallback((next: { filters: Record<string, FilterValue>; sort: SortSpec[]; page: number; pageSize: number }) => {
        setFiltersState(next.filters);
        setSortState(next.sort);
        setPageState(next.page);
        setPageSizeState(next.pageSize);
    }, []);

    useUrlSync(props.urlSync, {
        state: { filters, sort, page, pageSize },
        setState: setStateFromUrl,
        defaults: defaultsForUrl,
    });

    const setFilters = useCallback((next: Record<string, FilterValue>) => {
        setFiltersState(next);
        setPageState(1);
    }, []);
    // `sort` is read in the order SHOWN, so it is set in that order too: an order equal to the
    // declared one is stored as none, and the server applies the declaration instead of receiving
    // it back by name.
    const setSort = useCallback((next: SortSpec[]) => {
        setSortState(sameOrder(next, declaredSort) ? [] : next);
        setPageState(1);
    }, [declaredSort]);
    const setPage = useCallback((next: number) => {
        setPageState(Math.max(1, Math.floor(next)));
    }, []);
    const setPageSize = useCallback((next: number) => {
        setPageSizeState(clampPageSize(next));
        setPageState(1);
    }, []);
    const refetch = useCallback(() => {
        void query.refetch();
    }, [query]);

    const value = useMemo<UseEntityTableReturn>(() => ({
        records: (query.data?.records ?? []) as ReadonlyArray<RecordData>,
        total: query.data?.total ?? 0,
        isLoading: query.isLoading,
        isError: query.isError,
        error: query.error,
        filters,
        setFilters,
        sort: shownSort,
        setSort,
        declaredSort,
        page,
        setPage,
        pageSize,
        setPageSize,
        refetch,
        entity: props.entity,
    }), [
        query.data, query.isLoading, query.isError, query.error,
        filters, setFilters, shownSort, setSort, declaredSort, page, setPage, pageSize, setPageSize, refetch,
        props.entity,
    ]);

    return (
        <EntityTableContext.Provider value={value}>
            {props.children}
        </EntityTableContext.Provider>
    );
}

export function EntityTableProvider(props: EntityTableProviderProps): React.JSX.Element {
    const outerEntityCtx = useContext(EntityContext);
    if (!outerEntityCtx || outerEntityCtx.entity !== props.entity) {
        return (
            <EntityProvider entity={props.entity}>
                <EntityTableProviderInner {...props} />
            </EntityProvider>
        );
    }
    return <EntityTableProviderInner {...props} />;
}
