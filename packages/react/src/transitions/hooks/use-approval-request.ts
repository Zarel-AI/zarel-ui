// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * react-query useQuery wrapper for ONE approval request, read by id.
 *
 * Cache key: `approvalRequestKey(id)`, under the `['approval_requests']` prefix, so a decision
 * — which invalidates that prefix — refetches the request it decided.
 */

import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ApprovalRequestResponse } from '@zarel-ai/sdk';
import { requireDefaultStateMachineFetcher } from '../state-machine-fetcher.js';
import { approvalRequestKey } from '../invalidation-keys.js';

export function useApprovalRequest(
    approvalRequestId: string,
): UseQueryResult<ApprovalRequestResponse, unknown> {
    return useQuery<ApprovalRequestResponse, unknown>({
        queryKey: approvalRequestKey(approvalRequestId),
        queryFn: () => requireDefaultStateMachineFetcher().getApprovalRequest(approvalRequestId),
    });
}
