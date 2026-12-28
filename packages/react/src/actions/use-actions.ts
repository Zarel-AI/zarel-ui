// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `useActions(entity, recordId?)` — Spec 016 / M5.
 *
 * Reads `actionTools` filtered for the current entity from the surrounding
 * `<EntityProvider>`, and SEPARATED BY VERB on whether a record is named:
 *
 *  - with a `recordId`, the actions whose verb names a record — `read`, `update`, `delete`;
 *  - without one, the entity-level actions — `create`, `list`.
 *
 * That is the dispatch route's own division: `POST /runtime/actions/:name` refuses `read`,
 * `update` and `delete` without a `record_id` (`400 record_id_required`) and ignores one on
 * `create` and `list`. The parameter used to be ignored, so a row carried every action of its
 * entity, a `create` among them, and a panel with no record offered `update` buttons that could
 * only be refused.
 *
 * Note: this hook does NOT call any HTTP. The catalog has already been
 * fetched by `<EntityProvider>` (auto-fetch path) or supplied directly
 * (BYO-data path). Loading/error state is propagated from the provider.
 */

import { useMemo } from 'react';
import type { UserVisibleActionTool } from '@zarel-ai/sdk';
import { useEntityContext } from '../context/entity-context.js';

export interface UseActionsResult {
    actions: ReadonlyArray<UserVisibleActionTool>;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
}

/** The verbs whose dispatch names a record — the ones the route refuses without `record_id`. */
const RECORD_VERBS: ReadonlySet<UserVisibleActionTool['verb']> = new Set(['read', 'update', 'delete']);

/** Whether `action` is dispatched against one record, rather than against its entity. */
function isRecordAction(action: UserVisibleActionTool): boolean {
    return RECORD_VERBS.has(action.verb);
}

export function useActions(entity: string, recordId?: string | number): UseActionsResult {
    const ctx = useEntityContext();
    const onRecord = recordId !== undefined;
    // Memoised on the catalogue's own array, so a re-render over the same catalogue hands back
    // the same reference — the content `<EntityActionsProvider>` memoises its value on.
    const actions = useMemo(
        () => ctx.actionTools.filter((action) => isRecordAction(action) === onRecord),
        [ctx.actionTools, onRecord],
    );
    if (ctx.entity !== entity) {
        // The hook's `entity` arg must match the provider's entity. When they
        // diverge it usually means the consumer mounted the wrong provider.
        return {
            actions: [],
            isLoading: false,
            isError: true,
            error: new Error('actions.providerMismatch'),
        };
    }
    return {
        actions,
        isLoading: ctx.loading,
        isError: ctx.error !== null,
        error: ctx.error,
    };
}
