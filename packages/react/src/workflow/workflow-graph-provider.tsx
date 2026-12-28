// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `<WorkflowGraphProvider>` + `useWorkflowGraph()` — compound API.
 *
 * Mirrors the `<EntityActionsProvider>` pattern. Composes:
 *   - `useStateMachineDefinition(entity, field)` — catalog projection
 *   - When `recordId` is supplied, `useEntityRecord(entity, recordId)`
 *   - `deriveGraphData(tool, currentStateValue)` — pure transform
 *
 * The drop-in `<WorkflowGraph>` mounts this provider internally so both paths
 * share a single data computation (no duplicate fetches).
 */
import * as React from 'react';
import { EntityProvider } from '../context/entity-provider.js';
import { useOptionalEntityContext } from '../context/entity-context.js';
import { useEntityRecord } from '../records/use-entity-record.js';
import { deriveGraphData } from './derive-graph.js';
import { useStateMachineDefinition } from './use-state-machine-definition.js';
import type { WorkflowGraphData } from './types.js';

export interface WorkflowGraphProviderProps {
    entity: string;
    field: string;
    recordId?: number | string | null;
    children: React.ReactNode;
}

/**
 * Internal — exposed via context to the drop-in `<WorkflowGraph>` and the
 * public `useWorkflowGraph()` hook.
 */
const WorkflowGraphContext = React.createContext<WorkflowGraphData | null>(null);

function ProviderInner(props: WorkflowGraphProviderProps): React.ReactElement {
    const definition = useStateMachineDefinition(props.entity, props.field);

    const recordIdNormalized: number | string | null
        = props.recordId === undefined || props.recordId === null
            ? null
            : props.recordId;

    const recordQuery = useEntityRecord(
        props.entity,
        recordIdNormalized ?? '',
        { enabled: recordIdNormalized !== null },
    );

    const currentStateValue: string | null = React.useMemo(() => {
        if (recordIdNormalized === null) return null;
        if (!recordQuery.data) return null;
        const raw = (recordQuery.data != null && Object.prototype.hasOwnProperty.call(recordQuery.data, props.field) ? recordQuery.data[props.field] : undefined);
        if (raw === null || raw === undefined) return null;
        if (typeof raw === 'string') return raw;
        // A number or a boolean can name a state; an object cannot, and `[object Object]`
        // would match nothing while reading like a value the drift warning below could name.
        if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
        return null;
    }, [recordIdNormalized, recordQuery.data, props.field]);

    // Dev-only data-drift warning (SC-010).
    React.useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        if (recordIdNormalized === null || !definition.tool) return;
        if (currentStateValue === null) return;
        const declared = new Set<string>();
        for (const e of definition.tool.transitions) {
            declared.add(e.from);
            declared.add(e.to);
        }
        for (const s of definition.tool.target_states) declared.add(s);
        if (!declared.has(currentStateValue)) {
            // eslint-disable-next-line no-console
            console.warn(
                `[WorkflowGraph] record current state "${currentStateValue}" does not match `
                + `any declared state in the catalog for ${props.entity}.${props.field}`,
            );
        }
    }, [props.entity, props.field, currentStateValue, definition.tool, recordIdNormalized]);

    const data: WorkflowGraphData = React.useMemo(() => {
        const isLoading = definition.isLoading
            || (recordIdNormalized !== null && recordQuery.isLoading);
        // Catalog errors are fatal (the graph cannot render). Record-fetch
        // errors are soft (the graph still renders the static definition; only
        // the highlight is missing) — see FR-A06 sub-case / T030.
        const isError = definition.isError;
        const error = definition.error;
        const recordFetchError: Error | null = (recordIdNormalized !== null && recordQuery.isError && recordQuery.error)
            ? (recordQuery.error instanceof Error ? recordQuery.error : new Error(JSON.stringify(recordQuery.error) ?? 'unknown error'))
            : null;

        if (!definition.tool) {
            return {
                nodes: [],
                edges: [],
                currentState: null,
                isLoading,
                isError,
                error,
                recordError: recordFetchError,
                entity: props.entity,
                field: props.field,
                recordId: recordIdNormalized,
            };
        }
        const derived = deriveGraphData(definition.tool, currentStateValue);
        return {
            nodes: derived.nodes,
            edges: derived.edges,
            currentState: derived.nodes.find((n) => n.isActive)?.id ?? null,
            isLoading,
            isError,
            error,
            recordError: recordFetchError,
            entity: props.entity,
            field: props.field,
            recordId: recordIdNormalized,
        };
    }, [
        definition.tool,
        definition.isLoading,
        definition.isError,
        definition.error,
        recordQuery.isLoading,
        recordQuery.isError,
        recordQuery.error,
        currentStateValue,
        recordIdNormalized,
        props.entity,
        props.field,
    ]);

    return (
        <WorkflowGraphContext.Provider value={data}>
            {props.children}
        </WorkflowGraphContext.Provider>
    );
}

export function WorkflowGraphProvider(props: WorkflowGraphProviderProps): React.ReactElement {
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

export function useWorkflowGraph(): WorkflowGraphData {
    const ctx = React.useContext(WorkflowGraphContext);
    if (ctx === null) {
        throw new Error(
            'useWorkflowGraph must be called from inside a <WorkflowGraphProvider> '
            + 'or a <WorkflowGraph>. Wrap your tree.',
        );
    }
    return ctx;
}

/** Internal — used by the drop-in to read the data without leaking the context. */
export const __WorkflowGraphContextForDropin = WorkflowGraphContext;
