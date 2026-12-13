// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * react-query useMutation wrapper around `state_machine.resolveApprovalRequest`.
 *
 * On success, invalidates the same prefix set as `useCreateApprovalRequest`:
 * the queue, record detail/list, events timeline, instances.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import type {
    ApprovalRequestResolveInput,
    ApprovalRequestPatchResponse,
} from '@zarel-ai/sdk';
import { requireDefaultStateMachineFetcher } from '../state-machine-fetcher';
import { approvalRequestEntity } from '../approval-request-subject';
import { APPROVAL_REQUESTS_KEY } from '../invalidation-keys';

export interface ResolveTransitionVariables {
    approvalRequestId: string;
    body: ApprovalRequestResolveInput;
    /** Carry-along context for invalidation (the response shape doesn't always echo these). */
    entity_name?: string;
}

export function useResolveApprovalRequest(): UseMutationResult<
    ApprovalRequestPatchResponse,
    unknown,
    ResolveTransitionVariables
    > {
    const queryClient = useQueryClient();
    return useMutation<ApprovalRequestPatchResponse, unknown, ResolveTransitionVariables>({
        mutationFn: ({ approvalRequestId, body }) =>
            requireDefaultStateMachineFetcher().resolveApprovalRequest(approvalRequestId, body),
        onSuccess: (data, variables) => {
            void queryClient.invalidateQueries({ queryKey: APPROVAL_REQUESTS_KEY });
            const entityName = variables.entity_name ?? (data ? approvalRequestEntity(data) : undefined);
            if (entityName) {
                void queryClient.invalidateQueries({ queryKey: ['records', entityName] });
                void queryClient.invalidateQueries({ queryKey: ['state_machine_events', entityName] });
                void queryClient.invalidateQueries({ queryKey: ['state_machine_instances', entityName] });
            }
        },
    });
}
