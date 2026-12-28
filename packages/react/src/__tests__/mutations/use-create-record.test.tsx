// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useCreateRecord } from '../../mutations/use-create-record.js';
import { setDefaultRecordsFetcher, type RecordsFetcher } from '../../records/records-fetcher.js';

function wrapper(client: QueryClient): (props: { children: ReactNode }) => React.JSX.Element {
    // A named function, so a render failure names this wrapper rather than `<Anonymous>`.
    return function QueryWrapper({ children }: { children: ReactNode }): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

describe('useCreateRecord', () => {
    let client: QueryClient;
    let invalidateSpy: ReturnType<typeof vi.spyOn>;
    let createMock: Mock<RecordsFetcher['create']>;

    beforeEach(() => {
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        invalidateSpy = vi.spyOn(client, 'invalidateQueries');
        createMock = vi.fn<RecordsFetcher['create']>(async () => ({
            id: 1, title: 'Hello',
        }));
        setDefaultRecordsFetcher({
            get: vi.fn<RecordsFetcher['get']>(),
            create: createMock,
            update: vi.fn<RecordsFetcher['update']>(),
            list: vi.fn<RecordsFetcher['list']>(),
        });
    });

    afterEach(() => {
        setDefaultRecordsFetcher(undefined);
        vi.restoreAllMocks();
    });

    it('invokes records.create with the entity + payload', async () => {
        const { result } = renderHook(() => useCreateRecord('tasks'), { wrapper: wrapper(client) });
        result.current.mutate({ title: 'Hello' });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(createMock).toHaveBeenCalledWith('tasks', { title: 'Hello' });
    });

    it('invalidates [records, entity] on success', async () => {
        const { result } = renderHook(() => useCreateRecord('tasks'), { wrapper: wrapper(client) });
        result.current.mutate({ title: 'X' });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['records', 'tasks'] });
    });
});
