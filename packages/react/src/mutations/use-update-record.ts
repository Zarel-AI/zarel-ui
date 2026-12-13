// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Thin react-query useMutation wrapper around `records.update`. Spec 013
// FR-D01, FR-D04, FR-D05, FR-D06. PATCH semantics — caller composes the
// partial payload (typically from RHF's `dirtyFields`). On success:
// setQueryData on the item key with the fresh record FIRST, then
// invalidate `['records', entity]`. The order matters: invalidate then
// setQueryData would mark the item query stale and trigger a wasted
// background refetch that races with the setQueryData write.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import type { RecordResponse } from '@zarel-ai/sdk';
import { requireDefaultRecordsFetcher } from '../records/records-fetcher';
import { recordsInvalidationKey } from './invalidation-keys';

/** One update, carrying the consent token when it answers a `409 confirmation_required`. */
export interface UpdateRecordVariables {
    readonly patch: Record<string, unknown>;
    readonly confirmationToken?: string;
}

/** {@link useUpdateRecord} that can answer a challenge: the form's path, since any list removal may raise one. */
export function useConsentedUpdateRecord(
    entity: string,
    recordId: string | number,
): UseMutationResult<RecordResponse, unknown, UpdateRecordVariables> {
    const queryClient = useQueryClient();
    return useMutation<RecordResponse, unknown, UpdateRecordVariables>({
        mutationFn: ({ patch, confirmationToken }) => (confirmationToken === undefined
            ? requireDefaultRecordsFetcher().update(entity, recordId, patch)
            : requireDefaultRecordsFetcher().update(entity, recordId, patch, { confirmationToken })),
        onSuccess: (record) => {
            queryClient.setQueryData(recordsInvalidationKey(entity, recordId), record);
            void queryClient.invalidateQueries({ queryKey: recordsInvalidationKey(entity) });
        },
    });
}

export function useUpdateRecord(
    entity: string,
    recordId: string | number,
): UseMutationResult<RecordResponse, unknown, Record<string, unknown>> {
    const queryClient = useQueryClient();
    return useMutation<RecordResponse, unknown, Record<string, unknown>>({
        mutationFn: (patch) => requireDefaultRecordsFetcher().update(entity, recordId, patch),
        onSuccess: (record) => {
            queryClient.setQueryData(recordsInvalidationKey(entity, recordId), record);
            void queryClient.invalidateQueries({ queryKey: recordsInvalidationKey(entity) });
        },
    });
}
