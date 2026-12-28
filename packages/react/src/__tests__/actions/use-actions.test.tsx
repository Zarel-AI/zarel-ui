// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec 016 / M5 — `useActions` hook tests.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useActions } from '../../index.js';
import {
    RenderEnv,
    buildCatalogWithActions,
    installMockFetcher,
    uninstallMockFetcher,
    makeAction,
} from './test-helpers.js';

const wrapper = (catalog?: Parameters<typeof buildCatalogWithActions>[0] | ReturnType<typeof buildCatalogWithActions>) =>
    function Wrapper({ children }: { children: ReactNode }): React.JSX.Element {
        const built = Array.isArray(catalog) ? buildCatalogWithActions(catalog) : (catalog ?? buildCatalogWithActions([]));
        return (
            <RenderEnv catalog={built as ReturnType<typeof buildCatalogWithActions>}>
                {children}
            </RenderEnv>
        );
    };

describe('useActions', () => {
    beforeEach(() => { installMockFetcher(); });
    afterEach(() => { uninstallMockFetcher(); vi.restoreAllMocks(); });

    it('returns actions filtered for the entity', () => {
        const actions = [
            makeAction({ name: 'a1', entity: 'orders', verb: 'create' }),
            makeAction({ name: 'a2', entity: 'orders', verb: 'list' }),
        ];
        const { result } = renderHook(() => useActions('orders'), { wrapper: wrapper(actions) });
        expect(result.current.actions.map((a) => a.name)).toEqual(['a1', 'a2']);
    });

    it('honours recordId: read, update and delete with one, create and list without', () => {
        const actions = [
            makeAction({ name: 'c', entity: 'orders', verb: 'create' }),
            makeAction({ name: 'r', entity: 'orders', verb: 'read' }),
            makeAction({ name: 'u', entity: 'orders', verb: 'update' }),
            makeAction({ name: 'd', entity: 'orders', verb: 'delete' }),
            makeAction({ name: 'l', entity: 'orders', verb: 'list' }),
        ];
        const entityLevel = renderHook(() => useActions('orders'), { wrapper: wrapper(actions) });
        expect(entityLevel.result.current.actions.map((a) => a.name)).toEqual(['c', 'l']);
        // `0` is a record id the hook must not read as "no record": the split is on presence.
        const onRecord = renderHook(() => useActions('orders', 0), { wrapper: wrapper(actions) });
        expect(onRecord.result.current.actions.map((a) => a.name)).toEqual(['r', 'u', 'd']);
    });

    it('returns empty when no entries match', () => {
        const { result } = renderHook(() => useActions('orders'), { wrapper: wrapper([]) });
        expect(result.current.actions).toEqual([]);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);
        expect(result.current.error).toBe(null);
    });

    it('returns isError when entity arg mismatches the provider', () => {
        const actions = [makeAction({ name: 'a1', entity: 'orders', verb: 'create' })];
        const { result } = renderHook(() => useActions('books'), { wrapper: wrapper(actions) });
        expect(result.current.isError).toBe(true);
        // Spec-040: error.message carries the raw translation key.
        expect(result.current.error?.message).toBe('actions.providerMismatch');
    });

    it('respects native vs external provenance pass-through', () => {
        const actions = [
            makeAction({ name: 'native_op', entity: 'orders', verb: 'create' }),
            makeAction({ name: 'stripe.refund', entity: 'orders', verb: 'update', provenance: 'external', intent_type: 'external.stripe.refund' }),
        ];
        const { result } = renderHook(() => useActions('orders', 7), { wrapper: wrapper(actions) });
        const ext = result.current.actions.find((a) => a.name === 'stripe.refund');
        expect(ext?.provenance).toBe('external');
        expect(ext?.intent_type).toBe('external.stripe.refund');
    });

    it('isLoading reflects provider loading state when no catalog yet', () => {
        // No catalog passed → DirectProvider with empty catalog → loading=false.
        // This case is more useful as a sanity check than for AutoFetchProvider.
        const { result } = renderHook(() => useActions('orders'), { wrapper: wrapper([]) });
        expect(result.current.isLoading).toBe(false);
    });

    it('returns reference-stable identical content across re-renders for same catalog', () => {
        const actions = [makeAction({ name: 'a1', entity: 'orders', verb: 'create' })];
        // ONE catalogue object across renders, so the provider's `actionTools` is stable and the
        // hook's own filter is what the identity assertion measures.
        const Wrapper = wrapper(buildCatalogWithActions(actions));
        const { result, rerender } = renderHook(() => useActions('orders'), { wrapper: Wrapper });
        const first = result.current.actions;
        rerender();
        expect(result.current.actions).toBe(first);
    });
});
