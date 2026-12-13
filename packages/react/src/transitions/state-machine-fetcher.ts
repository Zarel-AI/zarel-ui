// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * State-machine fetcher registry (mirrors M2's `setDefaultRecordsFetcher`).
 *
 * The M4 hooks (`useApprovalRequests`, `useApprovalRequest`, `useStateMachineEvents`,
 * `useCreateApprovalRequest`, `useResolveApprovalRequest`) read from
 * this registry instead of importing the SDK directly. Consumers register
 * once at app startup, typically with `client.state_machine`.
 */

import type {
    StateMachineEventListParams,
    StateMachineEventListResponse,
    StateMachineInstanceListResponse,
    ApprovalRequestCreateBody,
    ApprovalRequestListParams,
    ApprovalRequestListResponse,
    ApprovalRequestResolveInput,
    ApprovalRequestPatchResponse,
    ApprovalRequestResponse,
} from '@zarel-ai/sdk';

export interface StateMachineFetcher {
    listInstances(): Promise<StateMachineInstanceListResponse>;
    listEvents(params?: StateMachineEventListParams): Promise<StateMachineEventListResponse>;
    listApprovalRequests(params?: ApprovalRequestListParams): Promise<ApprovalRequestListResponse>;
    /** One request by id. A request the caller may not read answers 404, like a missing one. */
    getApprovalRequest(approvalRequestId: string): Promise<ApprovalRequestResponse>;
    createApprovalRequest(body: ApprovalRequestCreateBody): Promise<ApprovalRequestResponse>;
    /** `ApprovalRequestResolveInput`, not the wire body: a `resolve` that can be handed a
     *  note-only patch and silently leave the request `pending` is the defect this seam was
     *  just fixed for. The SDK method it binds to narrows the same way. */
    resolveApprovalRequest(
        approvalRequestId: string,
        body: ApprovalRequestResolveInput,
    ): Promise<ApprovalRequestPatchResponse>;
}

let defaultStateMachineFetcher: StateMachineFetcher | undefined;

/**
 * Register the state-machine fetcher once at app startup. Typical wiring:
 *
 *     import { ZarelClient } from '@zarel-ai/sdk';
 *     import { setDefaultStateMachineFetcher } from '@zarel-ai/react';
 *
 *     const client = new ZarelClient({ baseUrl, token });
 *     setDefaultStateMachineFetcher(client.state_machine);
 */
export function setDefaultStateMachineFetcher(fetcher: StateMachineFetcher | undefined): void {
    defaultStateMachineFetcher = fetcher;
}

export function getDefaultStateMachineFetcher(): StateMachineFetcher | undefined {
    return defaultStateMachineFetcher;
}

export function requireDefaultStateMachineFetcher(): StateMachineFetcher {
    if (!defaultStateMachineFetcher) {
        throw new Error('transitions.fetcherNotConfigured');
    }
    return defaultStateMachineFetcher;
}
