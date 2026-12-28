// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * react-query useQuery wrapper for state-machine events (timeline data).
 *
 * Cache key: `stateMachineEventsKey(entity_name, instance_id?)`.
 */

import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import type {
    StateMachineEventListParams,
    StateMachineEventListResponse,
} from '@zarel-ai/sdk';
import { requireDefaultStateMachineFetcher } from '../state-machine-fetcher.js';
import { stateMachineEventsKey } from '../invalidation-keys.js';

export interface UseStateMachineEventsParams {
    entity_name: string;
    instance_id?: string;
}

export function useStateMachineEvents(
    params: UseStateMachineEventsParams,
): UseQueryResult<StateMachineEventListResponse, unknown> {
    const queryParams: StateMachineEventListParams = {
        entity_name: params.entity_name,
        ...(params.instance_id ? { instance_id: params.instance_id } : {}),
    };
    return useQuery<StateMachineEventListResponse, unknown>({
        queryKey: stateMachineEventsKey(params.entity_name, params.instance_id),
        queryFn: () => requireDefaultStateMachineFetcher().listEvents(queryParams),
        enabled: Boolean(params.entity_name),
    });
}
