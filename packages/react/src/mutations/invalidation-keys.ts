// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Canonical react-query key shape for record-related queries and mutations.
// Spec 013 FR-D02 + contracts/mutation-keys.md.
//
// Shapes:
//   ['records', entityName]                        — invalidation prefix (covers list + item)
//   ['records', entityName, recordId]              — single-record fetch
//   ['records', entityName, 'list', params?]       — list query (M3 will use this shape)

import type { QueryClient } from '@tanstack/react-query';
import { APPROVAL_REQUESTS_KEY, stateMachineEventsKey, stateMachineInstancesKey } from '../transitions/invalidation-keys.js';

export function recordsInvalidationKey(
    entity: string,
    recordId?: string | number,
): readonly unknown[] {
    return recordId === undefined
        ? ['records', entity]
        : ['records', entity, recordId];
}

/**
 * What a changed record makes stale, stated once: the record itself (its item and every list of
 * its entity), the history the state machine keeps of it (its events and its instances), and the
 * approval requests that concern it, which a write may raise or a decision settle. A transition taken
 * as a direct write moves a record's history exactly as one taken through a request does, so every hook
 * that writes a record — an update, a create, a dispatched action, a request, its resolution — applies
 * this and no other list of its own. Without an entity (a decision whose request names none) only the
 * requests are stale.
 */
export function invalidateChangedRecord(queryClient: QueryClient, entity: string | undefined): void {
    void queryClient.invalidateQueries({ queryKey: APPROVAL_REQUESTS_KEY });
    if (entity === undefined || entity === '') return;
    void queryClient.invalidateQueries({ queryKey: recordsInvalidationKey(entity) });
    void queryClient.invalidateQueries({ queryKey: stateMachineEventsKey(entity) });
    void queryClient.invalidateQueries({ queryKey: stateMachineInstancesKey(entity) });
}
