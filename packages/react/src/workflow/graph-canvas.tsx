// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Lazy-loaded React Flow canvas. Imported via `React.lazy` from
 * `<WorkflowGraph>` so the React-Flow JS chunk only evaluates client-side.
 *
 * INTERNAL — never re-exported from `@zarel-ai/react`.
 */
import * as React from 'react';
import { ReactFlow, Background, Controls } from '@xyflow/react';
// CSS lives inside the lazy chunk so SSR-only consumers that never import
// the canvas don't pay the CSS cost (FR-I01 carry-forward).
import '@xyflow/react/dist/style.css';
import { layoutGraph } from './layout/dagre-layout';
import { StateNode, type StateNodeType } from './nodes/state-node';
import { TransitionEdge, type TransitionEdgeType } from './edges/transition-edge';
import type { WorkflowStateNode, WorkflowTransitionEdge } from './types';

const NODE_TYPES = { stateNode: StateNode };
const EDGE_TYPES = { transitionEdge: TransitionEdge };

export interface GraphCanvasProps {
    readonly nodes: ReadonlyArray<WorkflowStateNode>;
    readonly edges: ReadonlyArray<WorkflowTransitionEdge>;
    readonly onStateClick?: (stateName: string) => void;
    readonly onTransitionClick?: (edge: { from: string; to: string }) => void;
}

export function GraphCanvas(props: GraphCanvasProps): React.ReactElement {
    const layout = React.useMemo(() => layoutGraph(props.nodes, props.edges), [props.nodes, props.edges]);

    const rfNodes: StateNodeType[] = React.useMemo(
        () => props.nodes.map((n) => ({
            id: n.id,
            type: 'stateNode',
            position: (Object.prototype.hasOwnProperty.call(layout.positions, n.id) ? layout.positions[n.id] : undefined) ?? { x: 0, y: 0 },
            data: {
                label: n.label,
                isActive: n.isActive,
                emphasis: n.emphasis,
                ...(props.onStateClick !== undefined ? { onActivate: props.onStateClick } : {}),
            },
        })),
        [props.nodes, layout.positions, props.onStateClick],
    );

    const rfEdges: TransitionEdgeType[] = React.useMemo(
        () => props.edges.map((e) => ({
            id: e.id,
            type: 'transitionEdge',
            source: e.from,
            target: e.to,
            data: {
                emphasis: e.emphasis,
                from: e.from,
                to: e.to,
                ...(e.label !== undefined ? { label: e.label } : {}),
                ...(props.onTransitionClick !== undefined ? { onActivate: props.onTransitionClick } : {}),
            },
        })),
        [props.edges, props.onTransitionClick],
    );

    return (
        <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            fitView
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            proOptions={{ hideAttribution: true }}
        >
            <Background />
            <Controls showInteractive={false} />
        </ReactFlow>
    );
}

export default GraphCanvas;
