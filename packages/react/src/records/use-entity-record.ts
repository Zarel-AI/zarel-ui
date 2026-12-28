// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Auto-fetch hook for a single record. Used by both <EntityForm mode="update">
// (init path) and <EntityRecordDetail>. Spec 013 FR-A03, FR-C02, FR-D02.
//
// Cache key shape: ['records', entityName, recordId] — matches the
// invalidation prefix written by useUpdateRecord on success, so a successful
// update populates this cache automatically.

import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import type { RecordResponse } from '@zarel-ai/sdk';
import { requireDefaultRecordsFetcher } from './records-fetcher.js';

export function useEntityRecord(
    entity: string,
    recordId: string | number,
    options?: { enabled?: boolean },
): UseQueryResult<RecordResponse, unknown> {
    return useQuery<RecordResponse, unknown>({
        queryKey: ['records', entity, recordId],
        queryFn: () => requireDefaultRecordsFetcher().get(entity, recordId),
        enabled: options?.enabled ?? true,
    });
}
