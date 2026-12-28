// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `<WorkflowGraph>` — drop-in component.
 *
 * Renders a read-only visual representation of the state machine declared on
 * `(entity, field)`. With optional `recordId`, highlights the record's
 * current state and emphasizes one-hop reachable transitions.
 *
 * Internally composes `<WorkflowGraphProvider>` so the drop-in and the
 * compound API share a single data computation (no double fetch).
 *
 * The `<ReactFlow>` shell is loaded via `React.lazy` + `<Suspense>` so the
 * component is SSR-safe — the React Flow JS only evaluates after
 * client-side hydration.
 */
import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { useI18n } from '../i18n/use-i18n.js';
import { GraphTextAlternative } from './a11y/graph-text-alternative.js';
import {
    WorkflowGraphProvider,
    __WorkflowGraphContextForDropin,
} from './workflow-graph-provider.js';

export interface WorkflowGraphProps {
    entity: string;
    field: string;
    recordId?: number | string | null;
    onStateClick?: (stateName: string) => void;
    onTransitionClick?: (edge: { from: string; to: string }) => void;
    /** Visual height; defaults to 360px. */
    height?: number | string;
    'data-testid'?: string;
}

const LazyGraphCanvas = React.lazy(() => import('./graph-canvas.js').then((mod) => ({ default: mod.GraphCanvas })));

function Skeleton({ height }: { height: number | string }): React.ReactElement {
    const { t } = useI18n();
    return (
        <div
            aria-busy="true"
            aria-label={t('common.loadingWorkflow')}
            style={{
                width: '100%',
                height,
                background: 'var(--cr-bg-subtle, #f4f4f5)',
                borderRadius: 8,
                animation: 'pulse 2s ease-in-out infinite',
            }}
            data-testid="workflow-graph-skeleton"
        />
    );
}

interface InnerProps extends WorkflowGraphProps {
    readonly resolvedHeight: number | string;
}

function WorkflowGraphInner(props: InnerProps): React.ReactElement {
    const { t } = useI18n();
    const ctx = React.useContext(__WorkflowGraphContextForDropin);
    if (ctx === null) {
        // Should never happen — the provider always wraps this — defensive return.
        return <></>;
    }

    if (ctx.isError && ctx.error) {
        return (
            <div role="alert" data-testid={props['data-testid'] ?? 'workflow-graph-error'}>
                {t('workflow.errorPrefix')}
                {thrownTextOf(ctx.error)}
            </div>
        );
    }

    if (ctx.isLoading && ctx.nodes.length === 0) {
        return <Skeleton height={props.resolvedHeight} />;
    }

    if (ctx.nodes.length === 0) {
        // No machine declared, OR user has zero authorization for the entity —
        // both resolve to the same empty-state UI per FR-B04.
        return (
            <div data-testid="workflow-graph-empty">
                {t('workflow.emptyState')}
            </div>
        );
    }

    return (
        <div
            style={{ position: 'relative', width: '100%', height: props.resolvedHeight }}
            data-testid={props['data-testid'] ?? 'workflow-graph'}
        >
            <GraphTextAlternative
                nodes={ctx.nodes}
                edges={ctx.edges}
                currentState={ctx.currentState}
            />
            {ctx.recordError && (
                <div
                    role="status"
                    data-testid="workflow-graph-record-error"
                    style={{
                        padding: '6px 10px',
                        marginBottom: 8,
                        background: 'var(--cr-bg-warning-subtle, #fff7ed)',
                        color: 'var(--cr-fg-warning, #92400e)',
                        fontSize: 12,
                        borderRadius: 4,
                    }}
                >
                    {t('workflow.highlightErrorPrefix')}
                    {thrownTextOf(ctx.recordError)}
                </div>
            )}
            <React.Suspense fallback={<Skeleton height={props.resolvedHeight} />}>
                <LazyGraphCanvas
                    nodes={ctx.nodes}
                    edges={ctx.edges}
                    onStateClick={props.onStateClick}
                    onTransitionClick={props.onTransitionClick}
                />
            </React.Suspense>
        </div>
    );
}

export function WorkflowGraph(props: WorkflowGraphProps): React.ReactElement {
    const resolvedHeight = props.height ?? 360;
    return (
        <WorkflowGraphProvider entity={props.entity} field={props.field} recordId={props.recordId ?? null}>
            <WorkflowGraphInner
                {...props}
                resolvedHeight={resolvedHeight}
            />
        </WorkflowGraphProvider>
    );
}
