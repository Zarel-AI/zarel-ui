// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { usePendingDecisions } from '../../transitions/hooks/use-pending-decisions.js';
import { setDefaultPendingDecisionsFetcher } from '../../fetchers/pending-decisions-fetcher.js';

const wrapper = ({ children }: { children: React.ReactNode }): React.ReactElement => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

afterEach(() => setDefaultPendingDecisionsFetcher(undefined));

describe('usePendingDecisions', () => {
    it('adds the two counts, one read each', async () => {
        const approvalRequests = vi.fn(async () => 2);
        const publications = vi.fn(async () => 3);
        setDefaultPendingDecisionsFetcher({ approvalRequests, publications });
        const { result } = renderHook(() => usePendingDecisions(), { wrapper });
        await waitFor(() => expect(result.current.total).toBe(5));
        expect(result.current).toMatchObject({ approvalRequests: 2, publications: 3, isPending: false });
        expect(approvalRequests).toHaveBeenCalledTimes(1);
        expect(publications).toHaveBeenCalledTimes(1);
    });

    it('counts a failed half as none and keeps the other', async () => {
        setDefaultPendingDecisionsFetcher({ approvalRequests: async () => { throw new Error('503'); }, publications: async () => 4 });
        const { result } = renderHook(() => usePendingDecisions(), { wrapper });
        await waitFor(() => expect(result.current.publications).toBe(4));
        expect(result.current.approvalRequests).toBeUndefined();
        expect(result.current.total).toBe(4);
    });

    it('asks nothing while disabled', () => {
        const approvalRequests = vi.fn(async () => 1);
        setDefaultPendingDecisionsFetcher({ approvalRequests, publications: async () => 1 });
        const { result } = renderHook(() => usePendingDecisions({ enabled: false }), { wrapper });
        expect(result.current.total).toBe(0);
        expect(approvalRequests).not.toHaveBeenCalled();
    });
});
