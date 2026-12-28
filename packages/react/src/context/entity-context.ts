// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import type {
    FieldToolDefinition,
    SortSpec,
    UserToolCatalog,
    UserVisibleAction,
    UserVisibleActionTool,
    UserVisibleTransitionTool,
} from '@zarel-ai/sdk';
import type { ContractWording } from './contract-wording.js';

export interface EntityContextValue {
    entity: string;
    fields: ReadonlyMap<string, FieldToolDefinition>;
    actions: ReadonlyArray<UserVisibleAction>;
    /**
     * Per-(entity, field) transition tool descriptors for the current
     * entity, pre-filtered by the catalog's trio-coupled visibility rule.
     * UI components use this to drive trigger / dialog UX.
     */
    transitionTools: ReadonlyArray<UserVisibleTransitionTool>;
    /**
     * Per-user authorized YAML actions for the current entity, filtered from
     * `catalog.dispatchable_actions`. Empty when the catalog declares no actions
     * for this entity or the user lacks the underlying capability.
     *
     * THE DISPATCHABLE LIST, NOT THE TOOL SURFACE. `catalog.actions` is what `mcp-server`
     * registers as MCP aliases — exposed actions only — and these buttons must offer every action
     * the actor may dispatch BY NAME, exposed or not: the bare `/runtime/records` surface sets
     * `enforceNamedActionRouting`, so a verb carrying a named action answers `action_required`
     * there. A button missing here is a verb with no path at all from the UI.
     */
    actionTools: ReadonlyArray<UserVisibleActionTool>;
    /**
     * Full user role list — needed by `<ApprovalRequestQueue>` to
     * compute the role-intersection default filter and the showAll
     * disabled-button branch. Empty when no catalog is available.
     */
    userRoles: ReadonlyArray<string>;
    /** The reader's own name as the catalog gives it; what a record's `owner_name` is compared with. Undefined when no catalog is available. */
    userName: string | undefined;
    /**
     * The order the server lists this entity in when the caller names no `sort`: the entity's
     * declared `default_sort`, off the catalog. Empty when it declares none, or when no
     * catalog is available — the server then orders by its own fallback, which this package does
     * not restate.
     */
    declaredSort: ReadonlyArray<SortSpec>;
    /**
     * The labels the catalog gives the contract's names (entity, field, state, role), the one
     * resolution every surface reads them through. The declared names while no catalog is available.
     */
    wording: ContractWording;
    loading: boolean;
    error: Error | null;
}

export interface EntityProviderProps {
    entity: string;
    catalog?: UserToolCatalog;
    children: React.ReactNode;
}

export const EntityContext = React.createContext<EntityContextValue | null>(null);

export function useEntityContext(): EntityContextValue {
    const ctx = React.useContext(EntityContext);
    if (ctx === null) {
        throw new Error('common.entityProviderMissing');
    }
    return ctx;
}

/**
 * Read the EntityContext without throwing when no provider is in the tree.
 * Use this when the consumer can render a fallback UI for the
 * unprovided case. Calling `useEntityContext()` inside a try/catch is a
 * Rules-of-Hooks violation — prefer this variant + a null check.
 */
export function useOptionalEntityContext(): EntityContextValue | null {
    return React.useContext(EntityContext);
}
