// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEntityRecords, recordsListInvalidationKey, useCreateRecord } from '../../index.js';
import { installMockSdk, uninstallMockSdk, makeRecords, makeListMock } from './test-helpers.js';

function wrapper(client: QueryClient): ({ children }: { children: React.ReactNode }) => React.JSX.Element {
    function Wrapper({ children }: { children: React.ReactNode }): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    }
    return Wrapper;
}

describe('useEntityRecords + recordsListInvalidationKey', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('uses canonical query key shape ["records", entity, "list", params]', async () => {
        const sdk = installMockSdk({ list: makeListMock(makeRecords(3), 3) });
        const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

        const { result } = renderHook(
            () => useEntityRecords('tasks', { limit: 10 }),
            { wrapper: wrapper(client) },
        );
        await waitFor(() => expect(result.current.data).toBeDefined());
        expect(sdk.list).toHaveBeenCalledTimes(1);

        const cached = client.getQueryData(['records', 'tasks', 'list', { limit: 10 }]);
        expect(cached).toBeDefined();
    });

    it('M2 mutation invalidation prefix-matches M3 list keys (FR-J03)', async () => {
        const sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

        const { result: listResult } = renderHook(
            () => useEntityRecords('tasks', { limit: 10 }),
            { wrapper: wrapper(client) },
        );
        await waitFor(() => expect(listResult.current.data).toBeDefined());
        const callCountAfterInitial = sdk.list.mock.calls.length;

        const { result: createResult } = renderHook(
            () => useCreateRecord('tasks'),
            { wrapper: wrapper(client) },
        );

        await createResult.current.mutateAsync({ title: 'New' });

        // After mutation, the list query is invalidated via prefix-match
        // (['records', 'tasks']) and react-query auto-refetches active queries
        // → SDK list is called again.
        await waitFor(() => {
            expect(sdk.list.mock.calls.length).toBeGreaterThan(callCountAfterInitial);
        });
    });

    it('recordsListInvalidationKey returns the canonical shape', () => {
        expect(recordsListInvalidationKey('tasks')).toEqual(['records', 'tasks', 'list']);
        expect(recordsListInvalidationKey('tasks', { limit: 5 })).toEqual([
            'records', 'tasks', 'list', { limit: 5 },
        ]);
    });
});
