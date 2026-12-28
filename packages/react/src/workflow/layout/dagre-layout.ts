// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Pure dagre wrapper: takes the derived `(nodes, edges)` and returns a map
 * from state name to {x, y} position. Deterministic — same input always
 * produces the same output (important for snapshot stability and a11y).
 */
import dagre from '@dagrejs/dagre';
import type { WorkflowStateNode, WorkflowTransitionEdge } from '../types.js';

const DEFAULT_NODE_WIDTH = 160;
const DEFAULT_NODE_HEIGHT = 56;

export interface LayoutOptions {
    /** Direction of layout flow. 'TB' = top-to-bottom, 'LR' = left-to-right. */
    readonly direction?: 'TB' | 'LR' | 'BT' | 'RL';
    readonly nodeWidth?: number;
    readonly nodeHeight?: number;
    /** Spacing between rank levels. */
    readonly rankSep?: number;
    /** Spacing between siblings on the same rank. */
    readonly nodeSep?: number;
}

export interface LayoutResult {
    readonly positions: Readonly<Record<string, { x: number; y: number }>>;
    readonly nodeWidth: number;
    readonly nodeHeight: number;
}

export function layoutGraph(
    nodes: ReadonlyArray<WorkflowStateNode>,
    edges: ReadonlyArray<WorkflowTransitionEdge>,
    options: LayoutOptions = {},
): LayoutResult {
    const direction = options.direction ?? 'TB';
    const nodeWidth = options.nodeWidth ?? DEFAULT_NODE_WIDTH;
    const nodeHeight = options.nodeHeight ?? DEFAULT_NODE_HEIGHT;
    const rankSep = options.rankSep ?? 60;
    const nodeSep = options.nodeSep ?? 40;

    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: direction, ranksep: rankSep, nodesep: nodeSep });

    for (const node of nodes) {
        g.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    }
    for (const edge of edges) {
        // dagre treats self-loops as single-node, no graph edge laid out — that's
        // fine; the rendering layer draws the self-loop curve from the node.
        if (edge.from !== edge.to) {
            g.setEdge(edge.from, edge.to);
        }
    }

    dagre.layout(g);

    const positions: Record<string, { x: number; y: number }> = {};
    for (const node of nodes) {
        const placed = g.node(node.id) as { x?: number; y?: number } | undefined;
        // dagre returns the CENTER of each node; React Flow expects the TOP-LEFT
        // of the node's bounding box. Translate by half-width / half-height.
        positions[node.id] = {
            x: (placed?.x ?? 0) - nodeWidth / 2,
            y: (placed?.y ?? 0) - nodeHeight / 2,
        };
    }

    return { positions, nodeWidth, nodeHeight };
}
