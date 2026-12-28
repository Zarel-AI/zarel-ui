// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Lower-level data hook backing <EntityTable> and the compound provider.
// react-query useQuery wrapper around RecordsFetcher.list. Cache key
// `['records', entity, 'list', params]` shares the prefix `['records', entity]`
// with M2's mutation invalidations, so creates / updates / deletes naturally
// invalidate active list queries via prefix-match.

import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import type { RecordListParams, RecordListResponse } from '@zarel-ai/sdk';
import { requireDefaultRecordsFetcher } from '../records/records-fetcher.js';

export interface UseEntityRecordsOptions {
    enabled?: boolean;
}

export type UseEntityRecordsReturn = UseQueryResult<RecordListResponse>;

export function useEntityRecords(
    entity: string,
    params?: RecordListParams,
    options?: UseEntityRecordsOptions,
): UseEntityRecordsReturn {
    return useQuery<RecordListResponse>({
        queryKey: ['records', entity, 'list', params],
        queryFn: () => requireDefaultRecordsFetcher().list(entity, params),
        enabled: options?.enabled ?? true,
    });
}

/**
 * Build the canonical react-query key for a list query. Useful for advanced
 * consumers calling `queryClient.invalidateQueries` directly. The record
 * mutations already invalidate the prefix `['records', entity]`, which
 * transitively invalidates this key — so most consumers will not need to call
 * this.
 */
export function recordsListInvalidationKey(
    entity: string,
    params?: RecordListParams,
): unknown[] {
    if (params === undefined) return ['records', entity, 'list'];
    return ['records', entity, 'list', params];
}
