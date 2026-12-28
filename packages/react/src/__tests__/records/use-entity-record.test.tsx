// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useEntityRecord } from '../../records/use-entity-record.js';
import { setDefaultRecordsFetcher, type RecordsFetcher } from '../../records/records-fetcher.js';

function wrapper(client: QueryClient): (props: { children: ReactNode }) => React.JSX.Element {
    // A named function, so a render failure names this wrapper rather than `<Anonymous>`.
    return function QueryWrapper({ children }: { children: ReactNode }): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

describe('useEntityRecord', () => {
    let client: QueryClient;
    let getMock: Mock<RecordsFetcher['get']>;

    beforeEach(() => {
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        getMock = vi.fn<RecordsFetcher['get']>(async () => ({
            id: 42, title: 'Buy milk',
        }));
        setDefaultRecordsFetcher({
            get: getMock,
            create: vi.fn<RecordsFetcher['create']>(),
            update: vi.fn<RecordsFetcher['update']>(),
            list: vi.fn<RecordsFetcher['list']>(),
        });
    });

    afterEach(() => {
        setDefaultRecordsFetcher(undefined);
        vi.restoreAllMocks();
    });

    it('invokes records.get with the right key and returns data', async () => {
        const { result } = renderHook(() => useEntityRecord('tasks', 42), { wrapper: wrapper(client) });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(getMock).toHaveBeenCalledWith('tasks', 42);
        expect(result.current.data).toEqual({ id: 42, title: 'Buy milk' });
    });

    it('shares cache across calls with the same key (single network call)', async () => {
        // Two simultaneous renders of the same hook should share the cached
        // promise — the mock fires once.
        const { result: r1 } = renderHook(() => useEntityRecord('tasks', 42), { wrapper: wrapper(client) });
        const { result: r2 } = renderHook(() => useEntityRecord('tasks', 42), { wrapper: wrapper(client) });

        await waitFor(() => expect(r1.current.isSuccess).toBe(true));
        await waitFor(() => expect(r2.current.isSuccess).toBe(true));

        expect(getMock).toHaveBeenCalledTimes(1);
    });

    it('respects enabled=false (no fetch)', async () => {
        const { result } = renderHook(
            () => useEntityRecord('tasks', 99, { enabled: false }),
            { wrapper: wrapper(client) },
        );
        // Wait a tick to make sure no fetch fires.
        await new Promise((r) => setTimeout(r, 20));
        expect(getMock).not.toHaveBeenCalled();
        expect(result.current.data).toBeUndefined();
    });
});
