// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `<EntityRecordWorkflow>` — convenience component.
 *
 * When `field` is supplied, behaves identically to `<WorkflowGraph>` with
 * `recordId` forwarded. When `field` is omitted, walks the entity's
 * state-machine fields (deduplicated `transitions[]`) and renders one
 * stacked `<WorkflowGraph>` per field; a field-name subheader appears when
 * ≥2 fields exist (matches the `<TransitionTimeline>` pattern).
 *
 * Throws a clear dev error when `recordId` is missing/null (mirrors the
 * `<EntityRecordActions>` invariant).
 */
import * as React from 'react';
import { EntityProvider } from '../context/entity-provider.js';
import { useEntityContext, useOptionalEntityContext } from '../context/entity-context.js';
import { useI18n } from '../i18n/use-i18n.js';
import { WorkflowGraph } from './workflow-graph.js';

export interface EntityRecordWorkflowProps {
    entity: string;
    recordId: number | string;
    field?: string;
    onStateClick?: (field: string, stateName: string) => void;
    onTransitionClick?: (field: string, edge: { from: string; to: string }) => void;
    height?: number | string;
}

function StackedWorkflows(props: EntityRecordWorkflowProps): React.ReactElement {
    const ctx = useEntityContext();
    const { t } = useI18n();
    // Locals, because the callbacks below are closures: TypeScript keeps a `!== undefined`
    // narrowing inside a closure for a `const`, and drops it for a property read like `props.field`.
    const { field, onStateClick, onTransitionClick } = props;

    // Transitions deduped by field_name. This `useMemo` sat BELOW the early return on the
    // `field` prop, so it ran on one render path and not the other — React counts hooks per
    // render and a component that returns early past one throws "Rendered more hooks than
    // during the previous render" the moment `props.field` changes. Only used further down;
    // it is up here because a hook's position is part of its contract.
    const fieldNames = React.useMemo(() => {
        const names = Array.from(new Set(ctx.transitionTools.map((t) => t.field_name)));
        return names.sort((a, b) => a.localeCompare(b));
    }, [ctx.transitionTools]);

    // Specific field requested — single graph, no subheader.
    if (field !== undefined) {
        return (
            <WorkflowGraph
                entity={props.entity}
                field={field}
                recordId={props.recordId}
                {...(onStateClick !== undefined
                    ? { onStateClick: (s: string) => onStateClick(field, s) }
                    : {})}
                {...(onTransitionClick !== undefined
                    ? { onTransitionClick: (e: { from: string; to: string }) => onTransitionClick(field, e) }
                    : {})}
                {...(props.height !== undefined ? { height: props.height } : {})}
            />
        );
    }

    if (fieldNames.length === 0) {
        // No state-machine fields on this entity — single empty-state, no stacking.
        return (
            <div data-testid="workflow-graph-empty">
                {t('workflow.emptyState')}
            </div>
        );
    }

    // Single graph, no subheader (matches M4 TransitionTimeline pattern).
    const only = fieldNames.length === 1 ? fieldNames[0] : undefined;
    if (only !== undefined) {
        return (
            <WorkflowGraph
                entity={props.entity}
                field={only}
                recordId={props.recordId}
                {...(onStateClick !== undefined
                    ? { onStateClick: (s: string) => onStateClick(only, s) }
                    : {})}
                {...(onTransitionClick !== undefined
                    ? { onTransitionClick: (e: { from: string; to: string }) => onTransitionClick(only, e) }
                    : {})}
                {...(props.height !== undefined ? { height: props.height } : {})}
            />
        );
    }

    // ≥2 state-machine fields — stack with subheaders.
    return (
        <div data-testid="entity-record-workflow-stack">
            {fieldNames.map((fname) => (
                <div key={fname} data-testid={`entity-record-workflow-field-${fname}`}>
                    <h3 style={{ fontSize: 14, margin: '8px 0 4px 0' }}>
                        {t('workflow.fieldSubheaderPrefix')}
                        {fname}
                    </h3>
                    <WorkflowGraph
                        entity={props.entity}
                        field={fname}
                        recordId={props.recordId}
                        {...(onStateClick !== undefined
                            ? { onStateClick: (s: string) => onStateClick(fname, s) }
                            : {})}
                        {...(onTransitionClick !== undefined
                            ? { onTransitionClick: (e: { from: string; to: string }) => onTransitionClick(fname, e) }
                            : {})}
                        {...(props.height !== undefined ? { height: props.height } : {})}
                    />
                </div>
            ))}
        </div>
    );
}

export function EntityRecordWorkflow(props: EntityRecordWorkflowProps): React.ReactElement {
    const { t } = useI18n();
    if (props.recordId === null || props.recordId === undefined) {
        throw new Error(
            '<EntityRecordWorkflow> requires a non-null `recordId` prop. '
            + t('workflow.entityFallbackHint'),
        );
    }

    // `useOptionalEntityContext` instead of `useEntityContext()` in a try/catch:
    // the throwing variant inside try/catch is a Rules-of-Hooks violation, and the
    // non-throwing one was written FOR this — see its docstring in entity-context.ts.
    const outer = useOptionalEntityContext();
    if (outer && outer.entity === props.entity) {
        return <StackedWorkflows {...props} />;
    }
    return (
        <EntityProvider entity={props.entity}>
            <StackedWorkflows {...props} />
        </EntityProvider>
    );
}
