// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Cache-key helpers for the action dispatch surface.
 *
 * Most consumers will not interact with these — `useDispatchAction` already
 * invalidates the relevant `records` keys (`recordsInvalidationKey`,
 * `recordsListInvalidationKey`) on success. These helpers exist for advanced
 * react-query introspection.
 */

export function actionDispatchesKey(
    entity: string,
    actionName: string,
    recordId?: string | number | null,
): readonly unknown[] {
    return ['actions', 'dispatch', entity, actionName, recordId ?? null];
}
