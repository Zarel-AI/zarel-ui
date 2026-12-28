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
import { ReactFlow, Background, Controls, Position } from '@xyflow/react';
import type { Node, Edge, OnNodesChange } from '@xyflow/react';
import { useI18n } from '../i18n/use-i18n.js';
import type {
    StateMachineEdit,
    StateMachineLayout,
} from '../forms/types.js';
import { StateMachineGraphProvider, useStateMachineGraph, computeDagreLayout } from './state-machine-graph-context.js';

export interface StateMachineViewerProps {
    readonly entity: string;
    readonly field: string;
    readonly value: StateMachineEdit;
    readonly readOnly?: boolean;
    readonly onSelectState?: (stateName: string) => void;
    readonly onSelectTransition?: (transitionId: string) => void;
    readonly onLayoutChange?: (layout: StateMachineLayout) => void;
}

function declaredLabel(i18n: unknown, locale: string): string | undefined {
    const byLocale = i18n as Record<string, { label?: string } | undefined> | undefined;
    return (byLocale != null && Object.prototype.hasOwnProperty.call(byLocale, locale) ? byLocale[locale] : undefined)?.label ?? byLocale?.['en']?.label;
}

function resolveStateLabel(state: { name: string; i18n: unknown }, locale: string): string {
    return declaredLabel(state.i18n, locale) ?? state.name;
}

/**
 * The nodes. The layout runs left to right (`computeDagreLayout`), so a link leaves a node on its
 * right and enters the next on its left; xyflow's default is top and bottom.
 */
export function viewerNodes(
    states: StateMachineEdit['states'],
    layout: StateMachineLayout,
    locale: string,
): Node[] {
    return states.map((s) => ({
        id: s.name,
        type: 'default',
        position: (Object.prototype.hasOwnProperty.call(layout.nodes, s.name) ? layout.nodes[s.name] : undefined) ?? { x: 0, y: 0 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: { label: resolveStateLabel(s, locale) },
    }));
}

/**
 * The links. A link carries a label only when its transition declares one: `from → to` repeats the
 * two nodes it joins (in their names, beside nodes worded in the reader's language) and sits under them.
 */
export function viewerEdges(transitions: StateMachineEdit['transitions'], locale: string): Edge[] {
    return transitions.map((t) => {
        const label = declaredLabel(t.i18n, locale);
        return {
            id: t.id,
            source: t.from,
            target: t.to,
            ...(label !== undefined ? { label } : {}),
        };
    });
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
        () => viewerNodes(edit.states, layoutFallback, locale),
        [edit.states, layoutFallback, locale],
    );

    const rfEdges: Edge[] = React.useMemo(
        () => viewerEdges(edit.transitions, locale),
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
