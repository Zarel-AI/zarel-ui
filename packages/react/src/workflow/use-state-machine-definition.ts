// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Hook returning the state-machine definition for a `(entity, field)` pair,
 * read from the surrounding `<EntityProvider>` context's `transitionTools`.
 *
 * Pure — no HTTP, no react-query. The catalog is already in context (M1+M4).
 */
import type { UserVisibleTransitionTool } from '@zarel-ai/sdk';
import { useEntityContext } from '../context/entity-context.js';

export interface StateMachineDefinitionResult {
    /** The matched catalog projection. `null` when the field has no machine declared. */
    readonly tool: UserVisibleTransitionTool | null;
    /** Convenience flag — `tool !== null`. */
    readonly isPresent: boolean;
    /** Loading state forwarded from `<EntityProvider>` (catalog is still fetching). */
    readonly isLoading: boolean;
    /** Error state forwarded from `<EntityProvider>`. */
    readonly isError: boolean;
    readonly error: Error | null;
}

export function useStateMachineDefinition(entity: string, field: string): StateMachineDefinitionResult {
    const ctx = useEntityContext();

    if (ctx.entity !== entity) {
        throw new Error(
            `useStateMachineDefinition: entity arg "${entity}" does not match the surrounding `
            + `<EntityProvider entity="${ctx.entity}">. Either pass the matching entity or `
            + 'mount the hook under a provider for the requested entity.',
        );
    }

    const tool = ctx.transitionTools.find((t) => t.field_name === field) ?? null;

    return {
        tool,
        isPresent: tool !== null,
        isLoading: ctx.loading,
        isError: ctx.error !== null,
        error: ctx.error,
    };
}
