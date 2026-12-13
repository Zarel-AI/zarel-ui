// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Debounced, RLS-scoped typeahead search for the reference picker (NG-002).
// Reuses the standard `RecordsFetcher.list` read path (no new/privileged read):
// a `contains` filter on the target entity's effective display field, ordered by
// it, requesting `cap + 1` rows to detect overflow for the "refine to see more"
// hint. react-query keys on the debounced query, so only the latest query's
// results are applied (last-query-wins).

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { RecordData } from '@zarel-ai/sdk';
import { useDebouncedValue } from '../lib/use-debounced-value';
import { requireDefaultRecordsFetcher } from './records-fetcher';

/** Minimum query length before a search fires (clarification 2026-07-20). */
export const MIN_SEARCH_QUERY_LENGTH = 2;

export interface RecordSearchResult {
    id: number;
    label: string;
}

export interface UseRecordSearchOptions {
    /** Max candidates shown (default 10). One extra is fetched to detect overflow. */
    cap?: number;
    /** Debounce window in ms (default 250). */
    debounceMs?: number;
}

export interface UseRecordSearchReturn {
    results: RecordSearchResult[];
    isSearching: boolean;
    /** True when more rows matched than the cap — drives the "refine" hint. */
    hasMore: boolean;
    /**
     * True when the search itself FAILED: no records fetcher registered, a fetcher that refuses
     * the entity, or a transport error. Kept apart from an empty result on purpose — rendered as
     * "No matches", a search that cannot run reads exactly like one that found nothing.
     */
    isError: boolean;
}

function labelOf(record: RecordData, displayField: string): string {
    const raw = (Object.prototype.hasOwnProperty.call(record, displayField) ? record[displayField] : undefined);
    // Display fields resolve to a non-referential scalar (contract-validated).
    if (typeof raw === 'string') return raw;
    if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
    return '';
}

/** How long a query holds still before it is searched, unless the caller says otherwise. */
export const SEARCH_DEBOUNCE_MS = 250;

export function useRecordSearch(
    entity: string,
    displayField: string | undefined,
    query: string,
    options?: UseRecordSearchOptions,
): UseRecordSearchReturn {
    const cap = options?.cap ?? 10;
    const debounceMs = options?.debounceMs ?? SEARCH_DEBOUNCE_MS;
    const live = query.trim();
    const debounced = useDebouncedValue(query, debounceMs).trim();
    const enabled = Boolean(displayField) && debounced.length >= MIN_SEARCH_QUERY_LENGTH;
    // A person's name is sealed and found by its digest: exactly the name, with no order to ask for (ADR-0153 Amendment 15).
    const sealedName = entity === 'users' && displayField === 'name';
    // The caller opens the dropdown as soon as the LIVE query reaches the min
    // length; treat the debounce-in-flight gap (live query ahead of debounced) as
    // "searching" so the dropdown shows a spinner rather than flashing "No matches".
    const liveEnabled = Boolean(displayField) && live.length >= MIN_SEARCH_QUERY_LENGTH;
    const debouncePending = live !== debounced;

    const result = useQuery({
        queryKey: ['record-search', entity, displayField, debounced, cap],
        enabled,
        queryFn: () =>
            requireDefaultRecordsFetcher().list(entity, sealedName
                ? { filters: { [displayField as string]: debounced }, limit: cap + 1 }
                : {
                    filters: { [displayField as string]: { op: 'contains', value: debounced } },
                    sort: [{ field: displayField as string, dir: 'asc' }],
                    limit: cap + 1,
                }),
    });

    const records = result.data?.records;
    // Memoize so the results array keeps a stable identity across renders while
    // the underlying data is unchanged — consumers can safely depend on it in
    // effects (e.g. resetting the active-highlight index) without churn.
    const { results, hasMore } = useMemo(() => {
        const rows = records ?? [];
        return {
            hasMore: rows.length > cap,
            results: rows
                .slice(0, cap)
                .filter((r): r is RecordData & { id: number } => typeof r.id === 'number')
                .map((r) => ({ id: r.id, label: displayField != null ? labelOf(r, displayField) : String(r.id) })),
        };
    }, [records, cap, displayField]);

    return { results, isSearching: liveEnabled && (debouncePending || result.isFetching), hasMore, isError: result.isError };
}
