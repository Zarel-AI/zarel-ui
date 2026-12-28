// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Debounced, RLS-scoped typeahead search for the reference picker (NG-002).
// Reuses the standard `RecordsFetcher.list` read path (no new/privileged read):
// a `contains` filter on the target entity's effective display field, ordered by
// it, requesting `cap + 1` rows to detect overflow for the "refine to see more"
// hint. react-query keys on the debounced query, so only the latest query's
// results are applied (last-query-wins).

import { useMemo } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { RecordData } from '@zarel-ai/sdk';
import { useDebouncedValue } from '../lib/use-debounced-value.js';
import { isSearchTooWide } from '../server-errors/search-too-wide.js';
import { requireDefaultRecordsFetcher } from './records-fetcher.js';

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
    /**
     * True when the engine refused to search by a PART of the text, because the entity holds too many
     * records to open their sealed values (ADR-0153 Amendment 20), and a search by the WHOLE value found
     * what it found (`results`, possibly none). The picker then says to type the whole name (`wholeAnswered`)
     * or to narrow the search, which is not "No matches": a part of a name may well match.
     */
    tooWide: boolean;
    /**
     * Only with `tooWide`: whether a search by the WHOLE value was answered (`users.name` is, by its digest;
     * any other sealed field is refused the same way). It decides what the picker may say — "type the whole
     * name" is true of the first and false of the second, which can only be told to narrow the search.
     */
    wholeAnswered: boolean;
}

/** What a search came to: its rows, and when it was refused as too wide, whether the whole value was still asked. */
type SearchAnswer =
    | { readonly records: RecordData[]; readonly tooWide: false }
    | { readonly records: RecordData[]; readonly tooWide: true; readonly wholeAnswered: boolean };

function labelOf(record: RecordData, displayField: string): string {
    const raw = (Object.prototype.hasOwnProperty.call(record, displayField) ? record[displayField] : undefined);
    // Display fields resolve to a non-referential scalar (contract-validated).
    if (typeof raw === 'string') return raw;
    if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
    return '';
}

/** Per client, the `[entity, field]` pairs found unable to answer a search by the whole value: kept beside the cache, not in it, so no eviction of a query forgets it. */
const WHOLE_UNANSWERED = new WeakMap<QueryClient, Set<string>>();

function wholeUnansweredOf(client: QueryClient): Set<string> {
    const known = WHOLE_UNANSWERED.get(client) ?? new Set<string>();
    WHOLE_UNANSWERED.set(client, known);
    return known;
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
    // The caller opens the dropdown as soon as the LIVE query reaches the min
    // length; treat the debounce-in-flight gap (live query ahead of debounced) as
    // "searching" so the dropdown shows a spinner rather than flashing "No matches".
    const liveEnabled = Boolean(displayField) && live.length >= MIN_SEARCH_QUERY_LENGTH;
    const debouncePending = live !== debounced;

    const queryClient = useQueryClient();
    const result = useQuery({
        queryKey: ['record-search', entity, displayField, debounced, cap],
        enabled,
        queryFn: async (): Promise<SearchAnswer> => {
            const fetcher = requireDefaultRecordsFetcher();
            const field = displayField as string;
            const sort = [{ field, dir: 'asc' as const }];
            try {
                // A person's name and a `personal` display field are sealed, and found by a part of the text like
                // any other: the server opens them in memory, up to a limit (ADR-0153 Amendment 20).
                const found = await fetcher.list(entity, { filters: { [field]: { op: 'contains', value: debounced } }, sort, limit: cap + 1 });
                return { records: found.records, tooWide: false };
            } catch (error) {
                if (!isSearchTooWide(error)) throw error;
                // Past the limit a whole name is still found: asked exactly, `users.name` is answered by its digest
                // and has no limit. That is the picker's own choice of what to ask next; the server stays honest
                // and refuses what it cannot answer completely. Of the sealed fields only `users.name` has that digest,
                // so for another this second request is refused the same way: not a failed search, but the answer
                // that the whole value is not answered either, and the person is told to narrow the search.
                // What it learned is kept, so a field that cannot answer the whole value is not asked again on every keystroke.
                const unanswered = wholeUnansweredOf(queryClient);
                const wholeKey = JSON.stringify([entity, field]);
                if (unanswered.has(wholeKey)) return { records: [], tooWide: true, wholeAnswered: false };
                try {
                    const whole = await fetcher.list(entity, { filters: { [field]: { op: 'eq', value: debounced } }, sort, limit: cap + 1 });
                    return { records: whole.records, tooWide: true, wholeAnswered: true };
                } catch (wholeError) {
                    if (!isSearchTooWide(wholeError)) throw wholeError;
                    unanswered.add(wholeKey);
                    return { records: [], tooWide: true, wholeAnswered: false };
                }
            }
        },
    });

    const records = result.data?.records;
    const tooWide = result.data?.tooWide === true;
    const wholeAnswered = result.data?.tooWide === true && result.data.wholeAnswered;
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

    return { results, isSearching: liveEnabled && (debouncePending || result.isFetching), hasMore, isError: result.isError, tooWide, wholeAnswered };
}
