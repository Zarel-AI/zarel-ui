// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useUpdateRecord } from '../../mutations/use-update-record.js';
import { setDefaultRecordsFetcher, type RecordsFetcher } from '../../records/records-fetcher.js';

function wrapper(client: QueryClient): (props: { children: ReactNode }) => React.JSX.Element {
    // A named function, so a render failure names this wrapper rather than `<Anonymous>`.
    return function QueryWrapper({ children }: { children: ReactNode }): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

describe('useUpdateRecord', () => {
    let client: QueryClient;
    let invalidateSpy: ReturnType<typeof vi.spyOn>;
    let setQueryDataSpy: ReturnType<typeof vi.spyOn>;
    let updateMock: Mock<RecordsFetcher['update']>;

    beforeEach(() => {
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        invalidateSpy = vi.spyOn(client, 'invalidateQueries');
        setQueryDataSpy = vi.spyOn(client, 'setQueryData');
        updateMock = vi.fn<RecordsFetcher['update']>(async () => ({
            id: 42, title: 'Updated',
        }));
        setDefaultRecordsFetcher({
            get: vi.fn<RecordsFetcher['get']>(),
            create: vi.fn<RecordsFetcher['create']>(),
            update: updateMock,
            list: vi.fn<RecordsFetcher['list']>(),
        });
    });

    afterEach(() => {
        setDefaultRecordsFetcher(undefined);
        vi.restoreAllMocks();
    });

    it('invokes records.update with the entity + recordId + patch', async () => {
        const { result } = renderHook(() => useUpdateRecord('tasks', 42), { wrapper: wrapper(client) });
        result.current.mutate({ title: 'Updated' });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(updateMock).toHaveBeenCalledWith('tasks', 42, { title: 'Updated' });
    });

    it('invalidates list+item AND setQueryData with the returned record on success', async () => {
        const { result } = renderHook(() => useUpdateRecord('tasks', 42), { wrapper: wrapper(client) });
        result.current.mutate({ title: 'Updated' });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['records', 'tasks'] });
        expect(setQueryDataSpy).toHaveBeenCalledWith(
            ['records', 'tasks', 42],
            { id: 42, title: 'Updated' },
        );
    });
});
