// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { FieldToolDefinition, SortSpec, UserToolCatalog } from '@zarel-ai/sdk';
import type { EntityContextValue } from './entity-context';
import { dispatchableActionsOf } from './dispatchable-actions';

// One frozen empty order, so a context without a declared one hands every render the same array.
const NO_DECLARED_SORT: ReadonlyArray<SortSpec> = Object.freeze([]);

/**
 * CATALOGUE → CONTEXT, IN ONE PLACE.
 *
 * This was a byte-identical 46-line copy in `entity-provider.tsx` and `auto-fetch-provider.tsx`,
 * and one change had to make the same edit at FOUR sites across the two — the very drift shape
 * that change was repairing. The BYO-catalog path and the auto-fetch path
 * must hand the same components the same `EntityContextValue`; nothing compared them, and a
 * partial edit compiles and passes.
 *
 * IT IMPORTS NO `@tanstack/react-query`, so the lazy boundary — consumers who always
 * supply `catalog` never resolving the auto-fetch chunk — is untouched by extracting it.
 */
export function buildContextValue(
    entity: string,
    catalog: UserToolCatalog | undefined,
    loading: boolean,
    fetchError: Error | null,
): EntityContextValue {
    if (!catalog) {
        return {
            entity,
            fields: new Map(),
            actions: [],
            transitionTools: [],
            actionTools: [],
            userRoles: [],
            declaredSort: NO_DECLARED_SORT,
            loading,
            error: fetchError,
        };
    }
    const tool = catalog.entities.find((e) => e.entity_name === entity);
    if (!tool) {
        return {
            entity,
            fields: new Map(),
            actions: [],
            transitionTools: (catalog.transitions ?? []).filter((t) => t.entity_name === entity),
            actionTools: dispatchableActionsOf(catalog).filter((a) => a.entity === entity),
            userRoles: catalog.user_roles ?? [],
            declaredSort: NO_DECLARED_SORT,
            loading: false,
            error: new Error(`Entity '${entity}' not in user catalog`),
        };
    }
    const fields = new Map<string, FieldToolDefinition>();
    for (const field of tool.fields) {
        fields.set(field.name, field);
    }
    return {
        entity,
        fields,
        actions: tool.actions,
        transitionTools: (catalog.transitions ?? []).filter((t) => t.entity_name === entity),
        actionTools: dispatchableActionsOf(catalog).filter((a) => a.entity === entity),
        userRoles: catalog.user_roles ?? [],
        declaredSort: tool.default_sort ?? NO_DECLARED_SORT,
        loading: false,
        error: null,
    };
}
