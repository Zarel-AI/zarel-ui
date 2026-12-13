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
import { requireDefaultStateMachineFetcher } from '../state-machine-fetcher';
import { APPROVAL_REQUESTS_KEY } from '../invalidation-keys';

export function useCreateApprovalRequest(): UseMutationResult<
    ApprovalRequestResponse,
    unknown,
    ApprovalRequestCreateBody
    > {
    const queryClient = useQueryClient();
    return useMutation<ApprovalRequestResponse, unknown, ApprovalRequestCreateBody>({
        mutationFn: (body) => requireDefaultStateMachineFetcher().createApprovalRequest(body),
        onSuccess: (_data, variables) => {
            void queryClient.invalidateQueries({ queryKey: APPROVAL_REQUESTS_KEY });
            void queryClient.invalidateQueries({ queryKey: ['records', variables.entity_name, variables.record_id] });
            void queryClient.invalidateQueries({ queryKey: ['records', variables.entity_name] });
            void queryClient.invalidateQueries({ queryKey: ['state_machine_events', variables.entity_name] });
            void queryClient.invalidateQueries({ queryKey: ['state_machine_instances', variables.entity_name] });
        },
    });
}
