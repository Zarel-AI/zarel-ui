// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Cache-key helpers for the M4 transition surfaces.
 *
 * Mirrors M2's `recordsInvalidationKey` and M3's `recordsListInvalidationKey`
 * patterns. Prefix-match invalidation: `['approval_requests']` covers all
 * queue queries; `['state_machine_events', entity_name]` covers all timelines
 * for that entity.
 */

import type { ApprovalRequestListParams } from '@zarel-ai/sdk';

/**
 * The prefix every approval-request read is cached under: the queue's lists and each request read by
 * id. Invalidating it reads them all again — after a decision, and after a change of the language a
 * held write's guards are rendered in.
 */
export const APPROVAL_REQUESTS_KEY = ['approval_requests'] as const;

export function approvalRequestsKey(params?: ApprovalRequestListParams): readonly unknown[] {
    return [...APPROVAL_REQUESTS_KEY, params ?? {}];
}

/** One request, read by id — under the `['approval_requests']` prefix a decision invalidates. */
export function approvalRequestKey(approvalRequestId: string): readonly unknown[] {
    return [...APPROVAL_REQUESTS_KEY, 'one', approvalRequestId];
}

export function stateMachineEventsKey(
    entity_name: string,
    instance_id?: string,
): readonly unknown[] {
    return instance_id === undefined
        ? ['state_machine_events', entity_name]
        : ['state_machine_events', entity_name, instance_id];
}

export function stateMachineInstancesKey(entity_name: string): readonly unknown[] {
    return ['state_machine_instances', entity_name];
}
