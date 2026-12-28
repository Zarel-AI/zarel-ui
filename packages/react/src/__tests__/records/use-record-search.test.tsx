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
import type { RecordsFetcher } from '../../records/records-fetcher.js';
import { useRecordSearch } from '../../records/use-record-search.js';
import { SchedulerProvider, createManualScheduler } from '../../scheduler/index.js';
import { installMockSdk, uninstallMockSdk } from '../list/test-helpers.js';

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

    it('finds a person by a part of their name, as any other display field (ADR-0153 Amendment 20)', async () => {
        const sdk = installMockSdk({ list: listMock([{ id: 7, name: 'Maria Lopez' }]) });
        const { result } = renderHook(
            () => useRecordSearch('users', 'name', 'mari', { debounceMs: 0, cap: 10 }),
            { wrapper: wrapper(client()) },
        );
        await waitFor(() => expect(result.current.results.length).toBe(1));
        expect(sdk.list).toHaveBeenCalledWith('users', {
            filters: { name: { op: 'contains', value: 'mari' } },
            sort: [{ field: 'name', dir: 'asc' }],
            limit: 11,
        });
        expect(result.current.results).toEqual([{ id: 7, label: 'Maria Lopez' }]);
    });

    describe('past the engine\'s limit for a search by a part (ADR-0153 Amendment 20)', () => {
        const tooWide = (): Error => Object.assign(new Error('too many'), { name: 'ZarelAPIError', code: 'search_too_wide', status: 400 });

        it('asks for the whole name next, finds it, and says the search by part was too wide', async () => {
            const list = vi.fn<RecordsFetcher['list']>(async (_entity, query) => {
                if ((query?.filters?.name as { op: string }).op === 'contains') throw tooWide();
                return { records: [{ id: 7, name: 'Maria Lopez' }], total: 1 };
            });
            installMockSdk({ list });
            const { result } = renderHook(() => useRecordSearch('users', 'name', 'Maria Lopez', { debounceMs: 0 }), { wrapper: wrapper(client()) });
            await waitFor(() => expect(result.current.results.length).toBe(1));
            expect(list).toHaveBeenLastCalledWith('users', { filters: { name: { op: 'eq', value: 'Maria Lopez' } }, sort: [{ field: 'name', dir: 'asc' }], limit: 11 });
            expect(result.current).toMatchObject({ isError: false, tooWide: true, results: [{ id: 7, label: 'Maria Lopez' }] });
        });

        it('says too wide, not an empty result, when the whole name finds nothing', async () => {
            const list = vi.fn<RecordsFetcher['list']>(async (_entity, query) => {
                if ((query?.filters?.name as { op: string }).op === 'contains') throw tooWide();
                return { records: [], total: 0 };
            });
            installMockSdk({ list });
            const { result } = renderHook(() => useRecordSearch('users', 'name', 'Mari', { debounceMs: 0 }), { wrapper: wrapper(client()) });
            await waitFor(() => expect(result.current.tooWide).toBe(true));
            expect(result.current).toMatchObject({ isError: false, results: [] });
        });

        it('says to narrow the search, not that the search failed, when the whole value is refused as too wide too (a sealed field with no digest)', async () => {
            const list = vi.fn<RecordsFetcher['list']>(async () => { throw tooWide(); });
            installMockSdk({ list });
            const { result } = renderHook(() => useRecordSearch('tasks', 'title', 'ab', { debounceMs: 0 }), { wrapper: wrapper(client()) });
            await waitFor(() => expect(result.current.tooWide).toBe(true));
            expect(result.current).toMatchObject({ isError: false, wholeAnswered: false, results: [] });
        });

        it('does not ask the whole value again of a field it learned cannot answer it', async () => {
            const list = vi.fn<RecordsFetcher['list']>(async () => { throw tooWide(); });
            installMockSdk({ list });
            const shared = client();
            const first = renderHook(() => useRecordSearch('tasks', 'title', 'ab', { debounceMs: 0 }), { wrapper: wrapper(shared) });
            await waitFor(() => expect(first.result.current.tooWide).toBe(true));
            expect(list).toHaveBeenCalledTimes(2);
            const second = renderHook(() => useRecordSearch('tasks', 'title', 'abc', { debounceMs: 0 }), { wrapper: wrapper(shared) });
            await waitFor(() => expect(second.result.current.tooWide).toBe(true));
            expect(list).toHaveBeenCalledTimes(3);
            expect(second.result.current).toMatchObject({ wholeAnswered: false, results: [] });
        });

        it('says the whole name answered, when it was', async () => {
            installMockSdk({ list: vi.fn<RecordsFetcher['list']>(async (_entity, query) => {
                if ((query?.filters?.name as { op: string }).op === 'contains') throw tooWide();
                return { records: [], total: 0 };
            }) });
            const { result } = renderHook(() => useRecordSearch('users', 'name', 'Mari', { debounceMs: 0 }), { wrapper: wrapper(client()) });
            await waitFor(() => expect(result.current.tooWide).toBe(true));
            expect(result.current.wholeAnswered).toBe(true);
        });

        it('is a failed search, never an empty one, when the error is another, whether the part or the whole raised it', async () => {
            const other = vi.fn<RecordsFetcher['list']>(async () => { throw new Error('boom'); });
            installMockSdk({ list: other });
            const first = renderHook(() => useRecordSearch('tasks', 'title', 'cd', { debounceMs: 0 }), { wrapper: wrapper(client()) });
            await waitFor(() => expect(first.result.current.isError).toBe(true));
            expect(other).toHaveBeenCalledTimes(1);
            const whole = vi.fn<RecordsFetcher['list']>(async (_entity, query) => {
                if ((query?.filters?.title as { op: string }).op === 'contains') throw tooWide();
                throw new Error('boom');
            });
            installMockSdk({ list: whole });
            const second = renderHook(() => useRecordSearch('tasks', 'title', 'ef', { debounceMs: 0 }), { wrapper: wrapper(client()) });
            await waitFor(() => expect(second.result.current.isError).toBe(true));
            expect(second.result.current.tooWide).toBe(false);
        });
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
