// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Pure: URL encode/decode utilities for opt-in table state sync.
// Defaults are omitted from the URL to keep URLs clean. Filters and sort
// are JSON-encoded; page and pageSize are plain strings.

import type { FilterValue, SortSpec } from '@zarel-ai/sdk';

export interface TableUrlState {
    filters: Record<string, FilterValue>;
    sort: SortSpec[];
    page: number;
    pageSize: number;
}

export interface DefaultsForUrl {
    filters: Record<string, FilterValue>;
    sort: SortSpec[];
    page: number;
    pageSize: number;
}

function key(name: string, ns?: string): string {
    return ns ? `${ns}_${name}` : name;
}

function shallowEqualScalar(a: unknown, b: unknown): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
}

export function encodeUrlState(
    state: TableUrlState,
    defaults: DefaultsForUrl,
    base: URLSearchParams,
    ns?: string,
): URLSearchParams {
    const out = new URLSearchParams(base);

    // Strip our prior table params from the base before re-encoding.
    out.delete(key('filters', ns));
    out.delete(key('sort', ns));
    out.delete(key('page', ns));
    out.delete(key('pageSize', ns));

    if (Object.keys(state.filters).length > 0 && !shallowEqualScalar(state.filters, defaults.filters)) {
        out.set(key('filters', ns), JSON.stringify(state.filters));
    }
    if (state.sort.length > 0 && !shallowEqualScalar(state.sort, defaults.sort)) {
        out.set(key('sort', ns), JSON.stringify(state.sort));
    }
    if (state.page !== defaults.page) {
        out.set(key('page', ns), String(state.page));
    }
    if (state.pageSize !== defaults.pageSize) {
        out.set(key('pageSize', ns), String(state.pageSize));
    }
    return out;
}

function tryParseJson<T>(raw: string, fallback: T, label: string): T {
    try {
        return JSON.parse(raw) as T;
    } catch {
        if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
            // eslint-disable-next-line no-console
            console.warn(`[@zarel-ai/react] urlSync: failed to parse ${label}; falling back to defaults.`);
        }
        return fallback;
    }
}

function clampInt(value: number, min: number, max: number): number {
    if (!Number.isFinite(value) || Number.isNaN(value)) return min;
    return Math.max(min, Math.min(max, Math.trunc(value)));
}

export function decodeUrlState(
    search: string,
    defaults: DefaultsForUrl,
    ns?: string,
): TableUrlState {
    const params = new URLSearchParams(search);
    const out: TableUrlState = {
        filters: defaults.filters,
        sort: defaults.sort,
        page: defaults.page,
        pageSize: defaults.pageSize,
    };

    const rawFilters = params.get(key('filters', ns));
    if (rawFilters !== null) {
        out.filters = tryParseJson<Record<string, FilterValue>>(rawFilters, defaults.filters, 'filters');
    }
    const rawSort = params.get(key('sort', ns));
    if (rawSort !== null) {
        const parsed = tryParseJson<SortSpec[]>(rawSort, defaults.sort, 'sort');
        out.sort = Array.isArray(parsed) ? parsed : defaults.sort;
    }
    const rawPage = params.get(key('page', ns));
    if (rawPage !== null) {
        out.page = clampInt(Number(rawPage), 1, Number.MAX_SAFE_INTEGER);
    }
    const rawPageSize = params.get(key('pageSize', ns));
    if (rawPageSize !== null) {
        out.pageSize = clampInt(Number(rawPageSize), 1, 200);
    }
    return out;
}
