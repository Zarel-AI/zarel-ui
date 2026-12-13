// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Actions fetcher registry — Spec 016 / M5. Mirrors M2's
 * `setDefaultRecordsFetcher` and M4's `setDefaultStateMachineFetcher`.
 *
 * Consumers register once at app startup, typically with `client.runtime.actions`.
 */

import type {
    ActionDispatchOptions,
    ActionDispatchParams,
    ActionDispatchSuccessResponse,
} from '@zarel-ai/sdk';

export interface ActionsFetcher {
    /**
     * `options.confirmationToken` completes the confirmation round-trip: a
     * `confirm` guard answers `409 confirmation_required`, and the SAME call
     * repeated with the challenge's token proceeds. `options.idempotencyKey` is the
     * write's `Idempotency-Key`, for sending the same write again from another call. Optional, so
     * `client.runtime.actions` stays assignable to this interface.
     */
    dispatch(
        actionName: string,
        params?: ActionDispatchParams,
        options?: ActionDispatchOptions,
    ): Promise<ActionDispatchSuccessResponse>;
}

let defaultActionsFetcher: ActionsFetcher | undefined;

export function setDefaultActionsFetcher(fetcher: ActionsFetcher | undefined): void {
    defaultActionsFetcher = fetcher;
}

export function getDefaultActionsFetcher(): ActionsFetcher | undefined {
    return defaultActionsFetcher;
}

export function requireDefaultActionsFetcher(): ActionsFetcher {
    if (!defaultActionsFetcher) {
        throw new Error('actions.fetcherNotConfigured');
    }
    return defaultActionsFetcher;
}
