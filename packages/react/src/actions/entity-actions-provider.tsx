// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `<EntityActionsProvider>` + `useEntityActions()` — compound API.
 *
 * Mirrors the `EntityTableProvider` + `useEntityTable` pattern. Exposes the
 * filtered actions list, dispatch handle, in-flight tracker, and last error
 * to consumers building custom layouts (e.g., a sidebar of action buttons in
 * a non-standard panel shape).
 */

import * as React from 'react';
import type {
    UserVisibleActionTool,
    ActionDispatchSuccessResponse,
    ZarelAPIError,
    ActionDispatchOptions,
} from '@zarel-ai/sdk';
import { EntityProvider } from '../context/entity-provider.js';
import { useOptionalEntityContext } from '../context/entity-context.js';
import { useActions } from './use-actions.js';
import { useDispatchAction } from './use-dispatch-action.js';

export interface EntityActionsProviderProps {
    entity: string;
    recordId?: string | number;
    children: React.ReactNode;
}

export interface UseEntityActionsReturn {
    actions: ReadonlyArray<UserVisibleActionTool>;
    /**
     * On `409 confirmation_required` the rejection is a `ZarelAPIError` carrying
     * `.confirmation`. Render EVERY `guards[].prompt` — the token
     * is bound to the whole set — then call this again with the SAME
     * `actionName`/`params` plus `{ confirmationToken: challenge.token }`.
     */
    dispatchAction: (
        actionName: string,
        params?: { payload?: Record<string, unknown> },
        options?: ActionDispatchOptions,
    ) => Promise<ActionDispatchSuccessResponse>;
    dispatching: string | null;
    error: ZarelAPIError | null;
    entity: string;
    recordId?: string | number;
    isLoading: boolean;
    isError: boolean;
}

interface ProviderContextValue {
    entity: string;
    recordId?: string | number;
    actions: ReadonlyArray<UserVisibleActionTool>;
    isLoading: boolean;
    isError: boolean;
    dispatcher: ReturnType<typeof useDispatchAction>;
}

const EntityActionsContext = React.createContext<ProviderContextValue | null>(null);

function ProviderInner(props: EntityActionsProviderProps): React.JSX.Element {
    const { actions, isLoading, isError } = useActions(props.entity, props.recordId);
    const dispatcher = useDispatchAction();
    const value: ProviderContextValue = React.useMemo(
        () => ({
            entity: props.entity,
            ...(props.recordId !== undefined ? { recordId: props.recordId } : {}),
            actions,
            isLoading,
            isError,
            dispatcher,
        }),
        [props.entity, props.recordId, actions, isLoading, isError, dispatcher],
    );
    return (
        <EntityActionsContext.Provider value={value}>
            {props.children}
        </EntityActionsContext.Provider>
    );
}

export function EntityActionsProvider(props: EntityActionsProviderProps): React.JSX.Element {
    // `useOptionalEntityContext` instead of `useEntityContext()` in a try/catch:
    // the throwing variant inside try/catch is a Rules-of-Hooks violation, and the
    // non-throwing one was written FOR this — see its docstring in entity-context.ts.
    const outer = useOptionalEntityContext();
    if (outer && outer.entity === props.entity) {
        return <ProviderInner {...props} />;
    }
    return (
        <EntityProvider entity={props.entity}>
            <ProviderInner {...props} />
        </EntityProvider>
    );
}

export function useEntityActions(): UseEntityActionsReturn {
    const ctx = React.useContext(EntityActionsContext);
    if (!ctx) {
        throw new Error(
            'useEntityActions must be called from inside <EntityActionsProvider>. Wrap your tree.',
        );
    }
    return {
        actions: ctx.actions,
        entity: ctx.entity,
        ...(ctx.recordId !== undefined ? { recordId: ctx.recordId } : {}),
        dispatching: ctx.dispatcher.dispatching,
        error: ctx.dispatcher.error,
        isLoading: ctx.isLoading,
        isError: ctx.isError,
        dispatchAction: async (actionName, params, options): Promise<ActionDispatchSuccessResponse> => {
            return await ctx.dispatcher.mutateAsync({
                actionName,
                entity: ctx.entity,
                recordId: ctx.recordId ?? null,
                ...(params !== undefined ? { params } : {}),
                ...(options?.confirmationToken !== undefined
                    ? { confirmationToken: options.confirmationToken }
                    : {}),
                ...(options?.idempotencyKey !== undefined ? { idempotencyKey: options.idempotencyKey } : {}),
            });
        },
    };
}
