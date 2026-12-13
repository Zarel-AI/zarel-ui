// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Canonical react-query key shape for record-related queries and mutations.
// Spec 013 FR-D02 + contracts/mutation-keys.md.
//
// Shapes:
//   ['records', entityName]                        — invalidation prefix (covers list + item)
//   ['records', entityName, recordId]              — single-record fetch
//   ['records', entityName, 'list', params?]       — list query (M3 will use this shape)

export function recordsInvalidationKey(
    entity: string,
    recordId?: string | number,
): readonly unknown[] {
    return recordId === undefined
        ? ['records', entity]
        : ['records', entity, recordId];
}
