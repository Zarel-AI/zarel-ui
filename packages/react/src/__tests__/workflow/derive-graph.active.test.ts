// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T033 — pure derivation: active state + emphasis classes.

import { describe, test, expect } from 'vitest';
import type { UserVisibleTransitionTool } from '@zarel-ai/sdk';
import { deriveGraphData } from '../../workflow/derive-graph.js';

function tool(transitions: ReadonlyArray<{ from: string; to: string }>): UserVisibleTransitionTool {
    return {
        entity_name: 'orders',
        field_name: 'status',
        request_tool_name: 'r',
        list_pending_tool_name: 'l',
        target_states: Array.from(new Set(transitions.map((t) => t.to))),
        transitions,
        actor_transitions: [],
        actor_requests: [],
        inspect: false,
    };
}

const ordersStatus = tool([
    { from: 'requested', to: 'approved' },
    { from: 'approved', to: 'shipped' },
    { from: 'shipped', to: 'delivered' },
    { from: 'requested', to: 'cancelled' },
    { from: 'approved', to: 'cancelled' },
]);

describe('deriveGraphData (active state + emphasis)', () => {
    test('currentStateValue === "approved" produces isActive: true only on approved', () => {
        const result = deriveGraphData(ordersStatus, 'approved');
        for (const n of result.nodes) {
            expect(n.isActive).toBe(n.id === 'approved');
        }
    });

    test('transitions with from === currentState get emphasis: emphasized', () => {
        const result = deriveGraphData(ordersStatus, 'approved');
        const outgoing = result.edges.filter((e) => e.from === 'approved');
        expect(outgoing).toHaveLength(2); // approved → shipped, approved → cancelled
        for (const e of outgoing) expect(e.emphasis).toBe('emphasized');
        const incoming = result.edges.filter((e) => e.to === 'approved');
        for (const e of incoming) expect(e.emphasis).toBe('de-emphasized');
    });

    test('unreachable states get emphasis: de-emphasized', () => {
        const result = deriveGraphData(ordersStatus, 'approved');
        // 'delivered' is NOT one-hop reachable from approved; 'shipped' and 'cancelled' ARE
        const stateById = new Map(result.nodes.map((n) => [n.id, n]));
        expect(stateById.get('delivered')!.emphasis).toBe('de-emphasized');
        expect(stateById.get('shipped')!.emphasis).toBe('normal');
        expect(stateById.get('cancelled')!.emphasis).toBe('normal');
        expect(stateById.get('approved')!.emphasis).toBe('normal'); // active itself
    });

    test('terminal active state (no outgoing transitions) renders with no emphasized transitions', () => {
        const result = deriveGraphData(ordersStatus, 'delivered');
        // Active node
        expect(result.nodes.find((n) => n.id === 'delivered')!.isActive).toBe(true);
        // No transitions have from === delivered → no emphasized transitions
        const emphasized = result.edges.filter((e) => e.emphasis === 'emphasized');
        expect(emphasized).toHaveLength(0);
    });

    test('record current state value not matching any declared state → currentState resolves to null', () => {
        const result = deriveGraphData(ordersStatus, 'unknown_state_xyz');
        // Behavior: derivation treats it as null (graph renders without highlight)
        expect(result.nodes.every((n) => !n.isActive)).toBe(true);
        for (const n of result.nodes) expect(n.emphasis).toBe('normal');
        for (const e of result.edges) expect(e.emphasis).toBe('normal');
    });
});
