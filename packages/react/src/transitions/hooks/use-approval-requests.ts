// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * react-query useQuery wrapper for the approval_requests list.
 *
 * Cache key: `approvalRequestsKey(params)`. Reads via the registered
 * state-machine fetcher (`setDefaultStateMachineFetcher`).
 */

import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import type {
    ApprovalRequestListParams,
    ApprovalRequestListResponse,
} from '@zarel-ai/sdk';
import { requireDefaultStateMachineFetcher } from '../state-machine-fetcher.js';
import { approvalRequestsKey } from '../invalidation-keys.js';

export function useApprovalRequests(
    params?: ApprovalRequestListParams,
): UseQueryResult<ApprovalRequestListResponse, unknown> {
    return useQuery<ApprovalRequestListResponse, unknown>({
        queryKey: approvalRequestsKey(params),
        queryFn: () => requireDefaultStateMachineFetcher().listApprovalRequests(params),
    });
}
