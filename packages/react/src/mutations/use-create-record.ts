// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Thin react-query useMutation wrapper around `records.create`. Spec 013
// FR-D01, FR-D03, FR-D05. On success, invalidates the canonical
// `['records', entity]` prefix key (covers list + item queries via
// react-query v5's prefix-match semantics).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import type { RecordResponse } from '@zarel-ai/sdk';
import { requireDefaultRecordsFetcher } from '../records/records-fetcher';
import { recordsInvalidationKey } from './invalidation-keys';

export function useCreateRecord(
    entity: string,
): UseMutationResult<RecordResponse, unknown, Record<string, unknown>> {
    const queryClient = useQueryClient();
    return useMutation<RecordResponse, unknown, Record<string, unknown>>({
        mutationFn: (data) => requireDefaultRecordsFetcher().create(entity, data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: recordsInvalidationKey(entity) });
        },
    });
}
