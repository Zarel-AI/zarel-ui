// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * QI-003 (reference-input-picker) — the picker's candidate search goes ONLY
 * through the standard RLS-scoped `RecordsFetcher.list` path (no bespoke or
 * privileged read), is disabled below the min query length / without a display
 * field, and maps rows to {id,label} by the display field. RLS enforcement of
 * `list` itself is covered by record-service integration tests; this gate proves
 * the picker introduces no bypass.
 */

import { describe, expect, it, afterEach, vi, type Mock } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { RecordData, RecordListResponse } from '@zarel-ai/sdk';
import type { RecordsFetcher } from '../../records/records-fetcher';
import { useRecordSearch } from '../../records/use-record-search';
import { SchedulerProvider, createManualScheduler } from '../../scheduler';
import { installMockSdk, uninstallMockSdk } from '../list/test-helpers';

function wrapper(client: QueryClient) {
    // The query each case searches is the hook's FIRST value, which a debounce answers at once, so
    // no case advances this scheduler.
    const scheduler = createManualScheduler();
    return function Wrapper({ children }: { children: React.ReactNode }): React.JSX.Element {
        return (
            <SchedulerProvider scheduler={scheduler}>
                <QueryClientProvider client={client}>{children}</QueryClientProvider>
            </SchedulerProvider>
        );
    };
}

function client(): QueryClient {
    return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
}

function rows(...codes: string[]): RecordData[] {
    return codes.map((plan_code, i) => ({ id: i + 1, plan_code }));
}

function listMock(records: RecordData[], total?: number): Mock<RecordsFetcher['list']> {
    return vi.fn<RecordsFetcher['list']>(async (): Promise<RecordListResponse> => ({ records, total: total ?? records.length }));
}

describe('useRecordSearch (QI-003)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('delegates to RecordsFetcher.list with a contains filter, asc sort, and limit=cap+1', async () => {
        const sdk = installMockSdk({ list: listMock(rows('acme', 'acorn')) });
        const { result } = renderHook(
            () => useRecordSearch('plans', 'plan_code', 'ac', { debounceMs: 0, cap: 10 }),
            { wrapper: wrapper(client()) },
        );
        await waitFor(() => expect(result.current.results.length).toBe(2));
        expect(sdk.list).toHaveBeenCalledWith('plans', {
            filters: { plan_code: { op: 'contains', value: 'ac' } },
            sort: [{ field: 'plan_code', dir: 'asc' }],
            limit: 11,
        });
        expect(result.current.results).toEqual([
            { id: 1, label: 'acme' },
            { id: 2, label: 'acorn' },
        ]);
    });

    it('does NOT search when the query is shorter than 2 characters', async () => {
        const sdk = installMockSdk({ list: listMock(rows('acme')) });
        const { result } = renderHook(
            () => useRecordSearch('plans', 'plan_code', 'a', { debounceMs: 0 }),
            { wrapper: wrapper(client()) },
        );
        await new Promise((r) => setTimeout(r, 20));
        expect(sdk.list).not.toHaveBeenCalled();
        expect(result.current.results).toEqual([]);
    });

    it('does NOT search when no display field is known', async () => {
        const sdk = installMockSdk({ list: listMock(rows('acme')) });
        const { result } = renderHook(
            () => useRecordSearch('plans', undefined, 'acme', { debounceMs: 0 }),
            { wrapper: wrapper(client()) },
        );
        await new Promise((r) => setTimeout(r, 20));
        expect(sdk.list).not.toHaveBeenCalled();
        expect(result.current.results).toEqual([]);
    });

    it('caps at `cap` and sets hasMore when the fetch returns cap+1 rows', async () => {
        const many = rows('ab1', 'ab2', 'ab3', 'ab4'); // cap=3 → returns 4
        const sdk = installMockSdk({ list: listMock(many) });
        const { result } = renderHook(
            () => useRecordSearch('plans', 'plan_code', 'ab', { debounceMs: 0, cap: 3 }),
            { wrapper: wrapper(client()) },
        );
        await waitFor(() => expect(result.current.results.length).toBe(3));
        expect(result.current.hasMore).toBe(true);
        expect(sdk.list).toHaveBeenCalledWith('plans', expect.objectContaining({ limit: 4 }));
    });
});
