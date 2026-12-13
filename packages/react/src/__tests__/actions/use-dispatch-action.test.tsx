// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec 016 / M5 — `useDispatchAction` hook tests.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ZarelAPIError } from '@zarel-ai/sdk';
import type { ReactNode } from 'react';
import { useDispatchAction } from '../../index';
import { setDefaultActionsFetcher } from '../../actions/actions-fetcher';
import {
    installMockFetcher,
    uninstallMockFetcher,
    makeQueryClient,
    type MockActionsFetcher,
} from './test-helpers';

const wrapper = (client: QueryClient) =>
    function Wrapper({ children }: { children: ReactNode }): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };

describe('useDispatchAction', () => {
    let fetcher: MockActionsFetcher;
    let client: QueryClient;

    beforeEach(() => {
        fetcher = installMockFetcher();
        client = makeQueryClient();
    });
    afterEach(() => {
        uninstallMockFetcher();
        vi.restoreAllMocks();
    });

    it('forwards record_id and the payload to the fetcher', async () => {
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });
        await act(async () => {
            await result.current.mutateAsync({
                actionName: 'place_order',
                entity: 'orders',
                recordId: 42,
                params: { payload: { reason: 'cx asked' } },
            });
        });
        expect(fetcher.dispatch).toHaveBeenCalledWith('place_order', expect.objectContaining({ record_id: 42, payload: { reason: 'cx asked' } }));
    });

    it('sends a given idempotency key as the dispatch option the SDK puts in Idempotency-Key', async () => {
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });
        await act(async () => {
            await result.current.mutateAsync({
                actionName: 'place_order',
                entity: 'orders',
                params: { payload: {} },
                idempotencyKey: 'd'.repeat(64),
            });
        });
        expect(fetcher.dispatch).toHaveBeenCalledWith('place_order', expect.anything(), { idempotencyKey: 'd'.repeat(64) });
    });

    it('invalidates records-list and per-record cache keys on success', async () => {
        const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });
        await act(async () => {
            await result.current.mutateAsync({ actionName: 'cancel', entity: 'orders', recordId: 7 });
        });
        // Two invalidations: list-key + per-record-key.
        expect(invalidateSpy).toHaveBeenCalledTimes(2);
    });

    it('does NOT invalidate per-record key when recordId is null/undefined', async () => {
        const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });
        await act(async () => {
            await result.current.mutateAsync({ actionName: 'bulk_close', entity: 'orders', recordId: null });
        });
        // Only the list key is invalidated.
        expect(invalidateSpy).toHaveBeenCalledTimes(1);
    });

    it('propagates ZarelAPIError on failure and exposes via .error', async () => {
        fetcher.dispatch.mockRejectedValueOnce(new ZarelAPIError(403, 'authorization_error', 'action_unauthorized', 'no'));
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });
        await act(async () => {
            try {
                await result.current.mutateAsync({ actionName: 'cancel', entity: 'orders', recordId: 5 });
            } catch {
                // expected
            }
        });
        await waitFor(() => expect(result.current.error).toBeInstanceOf(ZarelAPIError));
        expect(result.current.error?.code).toBe('action_unauthorized');
    });

    it('tracks dispatching field while in flight and clears on resolve', async () => {
        let release = (): void => undefined;
        fetcher.dispatch.mockImplementationOnce(() => new Promise((resolve) => {
            release = (): void => resolve({ success: true, data: null, resolved_via_action: 'cancel' });
        }));
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });

        let promise: Promise<unknown> | undefined;
        act(() => {
            promise = result.current.mutateAsync({ actionName: 'cancel', entity: 'orders', recordId: 5 });
        });
        await waitFor(() => expect(result.current.dispatching).toBe('cancel'));
        await act(async () => { release(); await promise; });
        await waitFor(() => expect(result.current.dispatching).toBe(null));
    });

    it('throws clear error when no fetcher is registered', async () => {
        setDefaultActionsFetcher(undefined);
        const { result } = renderHook(() => useDispatchAction(), { wrapper: wrapper(client) });
        await act(async () => {
            try {
                await result.current.mutateAsync({ actionName: 'cancel', entity: 'orders' });
                expect.fail('expected throw');
            } catch (err) {
                // Spec-040: dev-error throws carry the raw translation key.
                expect((err as Error).message).toBe('actions.fetcherNotConfigured');
            }
        });
    });
});
