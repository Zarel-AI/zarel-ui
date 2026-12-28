// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `useDispatchAction()` — Spec 016 / M5.
 *
 * react-query `useMutation` wrapper around the registered actions fetcher.
 * On success, invalidates what a changed record makes stale (`invalidateChangedRecord`: the
 * entity's records, their state-machine history and the approval requests) so consumer tables,
 * detail views and timelines refresh automatically.
 *
 * Tracks the action name currently in flight via the returned `dispatching`
 * field, enabling per-button loading state in `<EntityActions>`.
 */

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ActionDispatchOptions, ActionDispatchParams, ActionDispatchSuccessResponse, ZarelAPIError } from '@zarel-ai/sdk';
import { invalidateChangedRecord } from '../mutations/invalidation-keys.js';
import { requireDefaultActionsFetcher } from './actions-fetcher.js';

export interface DispatchActionVariables {
    actionName: string;
    entity: string;
    recordId?: string | number | null;
    params?: ActionDispatchParams;
    /**
     * The consent token from a prior `409 confirmation_required`.
     * Re-dispatch the SAME variables with this set to proceed; the token binds
     * the request as submitted, so changing anything else re-challenges.
     */
    confirmationToken?: string;
    /** The write's `Idempotency-Key`: the same write sent again under it is carried out once. */
    idempotencyKey?: string;
}

export interface UseDispatchActionResult {
    /** Invoke the dispatch. Throws ZarelAPIError on failure. */
    mutateAsync: (vars: DispatchActionVariables) => Promise<ActionDispatchSuccessResponse>;
    /** Action name currently in flight, or `null`. */
    dispatching: string | null;
    /** ZarelAPIError from the most recent failed dispatch, or `null`. */
    error: ZarelAPIError | null;
    /** Reset the error state (e.g., when the consumer dismisses the inline alert). */
    reset: () => void;
}

export function useDispatchAction(): UseDispatchActionResult {
    const queryClient = useQueryClient();
    const [dispatching, setDispatching] = React.useState<string | null>(null);
    const [error, setError] = React.useState<ZarelAPIError | null>(null);

    const mutation = useMutation<ActionDispatchSuccessResponse, ZarelAPIError, DispatchActionVariables>({
        mutationFn: async (vars) => {
            const fetcher = requireDefaultActionsFetcher();
            const params: ActionDispatchParams = {
                ...(vars.params ?? {}),
                ...(vars.recordId !== undefined ? { record_id: vars.recordId } : {}),
            };
            // Arity, not an `undefined` third arg: without a token or a key there is
            // no options object at all, so a fetcher (and the tests asserting on
            // one) sees exactly the call it saw before the round-trip existed.
            const options: ActionDispatchOptions = {
                ...(vars.confirmationToken !== undefined ? { confirmationToken: vars.confirmationToken } : {}),
                ...(vars.idempotencyKey !== undefined ? { idempotencyKey: vars.idempotencyKey } : {}),
            };
            return Object.keys(options).length === 0
                ? await fetcher.dispatch(vars.actionName, params)
                : await fetcher.dispatch(vars.actionName, params, options);
        },
        onMutate: (vars) => {
            setDispatching(vars.actionName);
            setError(null);
        },
        onSuccess: (_data, vars) => {
            setDispatching(null);
            // What a changed record makes stale (its lists, its history, its requests), so any mounted
            // <EntityTable> or timeline refreshes automatically.
            invalidateChangedRecord(queryClient, vars.entity);
        },
        onError: (err) => {
            setDispatching(null);
            setError(err);
        },
    });

    return {
        mutateAsync: mutation.mutateAsync,
        dispatching,
        error,
        reset: () => setError(null),
    };
}
