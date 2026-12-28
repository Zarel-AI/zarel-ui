// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * react-query useMutation wrapper around `state_machine.createApprovalRequest`.
 *
 * On success, invalidates the canonical query-key prefixes covering: queue
 * lists, the affected record (detail + list view), the entity's events
 * timeline, and the entity's instances list.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import type {
    ApprovalRequestCreateBody,
    ApprovalRequestResponse,
} from '@zarel-ai/sdk';
import { requireDefaultStateMachineFetcher } from '../state-machine-fetcher.js';
import { invalidateChangedRecord } from '../../mutations/invalidation-keys.js';

export function useCreateApprovalRequest(): UseMutationResult<
    ApprovalRequestResponse,
    unknown,
    ApprovalRequestCreateBody
    > {
    const queryClient = useQueryClient();
    return useMutation<ApprovalRequestResponse, unknown, ApprovalRequestCreateBody>({
        mutationFn: (body) => requireDefaultStateMachineFetcher().createApprovalRequest(body),
        onSuccess: (_data, variables) => {
            invalidateChangedRecord(queryClient, variables.entity_name);
        },
    });
}
