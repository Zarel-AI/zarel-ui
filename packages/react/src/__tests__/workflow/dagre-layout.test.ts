// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T024 — pure dagre wrapper tests.

import { describe, test, expect } from 'vitest';
import { layoutGraph } from '../../workflow/layout/dagre-layout.js';
import type { WorkflowStateNode, WorkflowTransitionEdge } from '../../workflow/types.js';

function n(id: string): WorkflowStateNode {
    return { id, label: id, isActive: false, emphasis: 'normal' };
}

function e(from: string, to: string): WorkflowTransitionEdge {
    return {
        id: `${from}__${to}`,
        from,
        to,
        emphasis: 'normal',
        requiresReason: false,
    };
}

describe('layoutGraph (pure)', () => {
    test('returns a position for every node', () => {
        const nodes = [n('a'), n('b'), n('c')];
        const edges = [e('a', 'b'), e('b', 'c')];
        const result = layoutGraph(nodes, edges);
        expect(result.positions['a']).toBeDefined();
        expect(result.positions['b']).toBeDefined();
        expect(result.positions['c']).toBeDefined();
        expect(typeof result.positions['a']!.x).toBe('number');
        expect(typeof result.positions['a']!.y).toBe('number');
    });

    test('layout is deterministic across calls with the same input', () => {
        const nodes = [n('a'), n('b'), n('c')];
        const edges = [e('a', 'b'), e('b', 'c')];
        const r1 = layoutGraph(nodes, edges);
        const r2 = layoutGraph(nodes, edges);
        expect(r1.positions).toEqual(r2.positions);
    });

    test('handles disconnected graphs (orphan nodes get positions)', () => {
        const nodes = [n('a'), n('b'), n('orphan')];
        const edges = [e('a', 'b')]; // orphan has no incident transition
        const result = layoutGraph(nodes, edges);
        expect(result.positions['orphan']).toBeDefined();
        expect(typeof result.positions['orphan']!.x).toBe('number');
        expect(typeof result.positions['orphan']!.y).toBe('number');
    });
});
