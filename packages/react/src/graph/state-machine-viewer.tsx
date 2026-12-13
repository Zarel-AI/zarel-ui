// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <StateMachineViewer>.
 *
 * Read-or-edit graph display. Composes the existing graph-canvas
 * primitives (state-node + transition-edge) with state-machine-edit
 * data. Node-drag fires onLayoutChange so the host can persist into
 * i18n.layout.
 */
import * as React from 'react';
import { ReactFlow, Background, Controls } from '@xyflow/react';
import type { Node, Edge, OnNodesChange } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useI18n } from '../i18n/use-i18n';
import type {
    StateMachineEdit,
    StateMachineLayout,
} from '../forms/types';
import { StateMachineGraphProvider, useStateMachineGraph, computeDagreLayout } from './state-machine-graph-context';

export interface StateMachineViewerProps {
    readonly entity: string;
    readonly field: string;
    readonly value: StateMachineEdit;
    readonly readOnly?: boolean;
    readonly onSelectState?: (stateName: string) => void;
    readonly onSelectTransition?: (transitionId: string) => void;
    readonly onLayoutChange?: (layout: StateMachineLayout) => void;
}

function resolveStateLabel(state: { name: string; i18n: unknown }, locale: string): string {
    const i18n = state.i18n as Record<string, { label?: string } | undefined>;
    return (i18n != null && Object.prototype.hasOwnProperty.call(i18n, locale) ? i18n[locale] : undefined)?.label ?? i18n?.['en']?.label ?? state.name;
}

export function StateMachineViewer(props: StateMachineViewerProps): React.ReactElement {
    return (
        <StateMachineGraphProvider initial={props.value}>
            <StateMachineViewerBody {...props} />
        </StateMachineGraphProvider>
    );
}

function StateMachineViewerBody(props: StateMachineViewerProps): React.ReactElement {
    const { locale } = useI18n();
    const { edit, setLayout } = useStateMachineGraph();

    const layoutFallback = React.useMemo(
        () => edit.layout ?? computeDagreLayout(edit.states, edit.transitions),
        [edit.layout, edit.states, edit.transitions],
    );

    const rfNodes: Node[] = React.useMemo(
        () => edit.states.map((s) => ({
            id: s.name,
            type: 'default',
            position: (Object.prototype.hasOwnProperty.call(layoutFallback.nodes, s.name) ? layoutFallback.nodes[s.name] : undefined) ?? { x: 0, y: 0 },
            data: { label: resolveStateLabel(s, locale) },
        })),
        [edit.states, layoutFallback, locale],
    );

    const rfEdges: Edge[] = React.useMemo(
        () => edit.transitions.map((t) => ({
            id: t.id,
            source: t.from,
            target: t.to,
            label: t.i18n ? resolveStateLabel({ name: `${t.from}→${t.to}`, i18n: t.i18n }, locale) : `${t.from} → ${t.to}`,
        })),
        [edit.transitions, locale],
    );

    const onNodesChange: OnNodesChange = React.useCallback((changes) => {
        // Only react to position commits (drag end) — ignore selection/dim changes. xyflow 13 hands a `NodeChangeset`, which iterates its changes.
        const positionUpdates: Record<string, { x: number; y: number }> = {};
        for (const c of changes) {
            if (c.type === 'position' && c.position && !c.dragging) {
                positionUpdates[c.id] = c.position;
            }
        }
        if (Object.keys(positionUpdates).length === 0) return;
        const nextLayout: StateMachineLayout = {
            nodes: { ...(edit.layout?.nodes ?? {}), ...positionUpdates },
        };
        setLayout(nextLayout);
        props.onLayoutChange?.(nextLayout);
    }, [edit.layout, setLayout, props]);

    return (
        <div data-testid={`state-machine-viewer-${props.entity}-${props.field}`} style={{ height: 480, width: '100%' }}>
            <ReactFlow
                nodes={rfNodes}
                edges={rfEdges}
                nodesDraggable={!props.readOnly}
                nodesConnectable={!props.readOnly}
                elementsSelectable
                onNodesChange={onNodesChange}
                onNodeClick={(_e, n) => props.onSelectState?.(n.id)}
                onEdgeClick={(_e, e) => props.onSelectTransition?.(e.id)}
                proOptions={{ hideAttribution: true }}
                fitView
            >
                <Background />
                <Controls showInteractive={false} />
            </ReactFlow>
        </div>
    );
}
