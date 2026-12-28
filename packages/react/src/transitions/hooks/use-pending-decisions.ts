// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * How many decisions wait on the person: approval requests they may resolve plus publications
 * awaiting their approval, each one cheap count of its own plane.
 *
 * The approvals' count is cached under the `['approval_requests']` prefix, so deciding a request reads it
 * again. A count that failed is `undefined` and adds nothing: the bell sits in the chrome of every screen,
 * and the screen that owns each queue reports its own errors.
 */
import { useQuery } from '@tanstack/react-query';
import { requireDefaultPendingDecisionsFetcher } from '../../fetchers/pending-decisions-fetcher.js';
import { APPROVAL_REQUESTS_KEY } from '../invalidation-keys.js';

export interface PendingDecisions {
    readonly approvalRequests: number | undefined;
    readonly publications: number | undefined;
    /** The two added; what is not known counts as none. */
    readonly total: number;
    readonly isPending: boolean;
}

export const PENDING_APPROVAL_REQUESTS_KEY = [...APPROVAL_REQUESTS_KEY, 'pending-count'] as const;
export const PENDING_PUBLICATIONS_KEY = ['publications', 'pending-count'] as const;

export function usePendingDecisions(options: { readonly enabled?: boolean } = {}): PendingDecisions {
    const enabled = options.enabled ?? true;
    const approvals = useQuery({
        queryKey: PENDING_APPROVAL_REQUESTS_KEY,
        queryFn: () => requireDefaultPendingDecisionsFetcher().approvalRequests(),
        enabled,
        retry: false,
    });
    const publications = useQuery({
        queryKey: PENDING_PUBLICATIONS_KEY,
        queryFn: () => requireDefaultPendingDecisionsFetcher().publications(),
        enabled,
        retry: false,
    });
    return {
        approvalRequests: approvals.data,
        publications: publications.data,
        total: (approvals.data ?? 0) + (publications.data ?? 0),
        isPending: enabled && (approvals.isPending || publications.isPending),
    };
}
