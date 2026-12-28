// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A record's history is stale the moment the record changes, whichever hook changed it.
 *
 * The invalidation of `state_machine_events` and `state_machine_instances` lived in the two approval-request
 * hooks alone, so a transition taken as a DIRECT write (an update, a dispatched action) left the record's
 * timeline as it was until a reload. What a changed record makes stale is one rule — `invalidateChangedRecord` —
 * and each hook that writes a record applies it.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useUpdateRecord, useCreateRecord, useDispatchAction } from '../../index.js';
import { useConsentedUpdateRecord } from '../../mutations/use-update-record.js';
import { useCreateApprovalRequest } from '../../transitions/hooks/use-create-approval-request.js';
import { useResolveApprovalRequest } from '../../transitions/hooks/use-resolve-approval-request.js';
import { setDefaultRecordsFetcher, type RecordsFetcher } from '../../records/records-fetcher.js';
import { setDefaultStateMachineFetcher, type StateMachineFetcher } from '../../transitions/state-machine-fetcher.js';
import { installMockFetcher, uninstallMockFetcher } from '../actions/test-helpers.js';

const wrapper = (client: QueryClient) =>
    function Wrapper({ children }: { children: ReactNode }): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };

/** What a change of a `tasks` record makes stale: the record, its history, and the requests that concern it. */
const STALE = [
    ['approval_requests'],
    ['records', 'tasks'],
    ['state_machine_events', 'tasks'],
    ['state_machine_instances', 'tasks'],
];

describe('a changed record makes its history stale', () => {
    let client: QueryClient;
    let invalidated: unknown[];

    beforeEach(() => {
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        invalidated = [];
        vi.spyOn(client, 'invalidateQueries').mockImplementation(((filters: { queryKey: unknown[] }) => {
            invalidated.push(filters.queryKey);
            return Promise.resolve();
        }) as never);
        const record = { id: 42, status: 'approved' };
        setDefaultRecordsFetcher({
            get: vi.fn(), list: vi.fn(),
            create: vi.fn<RecordsFetcher['create']>(async () => record),
            update: vi.fn<RecordsFetcher['update']>(async () => record),
        } as unknown as RecordsFetcher);
        setDefaultStateMachineFetcher({
            createApprovalRequest: vi.fn(async () => ({})),
            resolveApprovalRequest: vi.fn(async () => ({})),
        } as unknown as StateMachineFetcher);
        installMockFetcher();
    });
    afterEach(() => {
        setDefaultRecordsFetcher(undefined);
        setDefaultStateMachineFetcher(undefined);
        uninstallMockFetcher();
        vi.restoreAllMocks();
    });

    const expectStale = (): void => {
        for (const key of STALE) expect(invalidated).toContainEqual(key);
    };

    it('an update', async () => {
        const { result } = renderHook(() => useUpdateRecord('tasks', 42), { wrapper: wrapper(client) });
        await act(async () => { await result.current.mutateAsync({ status: 'approved' }); });
        expectStale();
    });

    it('a consented update', async () => {
        const { result } = renderHook(() => useConsentedUpdateRecord('tasks', 42), { wrapper: wrapper(client) });
        await act(async () => { await result.current.mutateAsync({ patch: { status: 'approved' } }); });
        expectStale();
    });

    it('a create', async () => {
        const { result } = renderHook(() => useCreateRecord('tasks'), { wrapper: wrapper(client) });
        await act(async () => { await result.current.mutateAsync({ status: 'new' }); });
        expectStale();
    });

    it('a dispatched action over a record', async () => {
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });
        await act(async () => { await result.current.mutateAsync({ actionName: 'approve', entity: 'tasks', recordId: 42 }); });
        expectStale();
    });

    it('a request to take a transition', async () => {
        const { result } = renderHook(() => useCreateApprovalRequest(), { wrapper: wrapper(client) });
        await act(async () => { await result.current.mutateAsync({ entity_name: 'tasks', record_id: '42' } as never); });
        await waitFor(() => expectStale());
    });

    it('the resolution of a request', async () => {
        const { result } = renderHook(() => useResolveApprovalRequest(), { wrapper: wrapper(client) });
        await act(async () => { await result.current.mutateAsync({ approvalRequestId: 'r1', body: {} as never, entity_name: 'tasks' }); });
        await waitFor(() => expectStale());
    });
});
