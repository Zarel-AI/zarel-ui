// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T023 — pure derivation tests.

import { describe, test, expect } from 'vitest';
import type { UserVisibleTransitionTool } from '@zarel-ai/sdk';
import { deriveGraphData } from '../../workflow/derive-graph.js';

function tool(input: {
    transitions: ReadonlyArray<{ from: string; to: string; requires_reason?: boolean }>;
    target_states?: ReadonlyArray<string>;
}): UserVisibleTransitionTool {
    return {
        entity_name: 'orders',
        field_name: 'status',
        request_tool_name: 'r',
        list_pending_tool_name: 'l',
        target_states: input.target_states ?? Array.from(new Set(input.transitions.map((t) => t.to))),
        transitions: input.transitions,
        actor_transitions: [],
        actor_requests: [],
        inspect: false,
    };
}

describe('deriveGraphData (pure)', () => {
    test('union of from + to + target_states → states set', () => {
        const t = tool({
            transitions: [
                { from: 'a', to: 'b' },
                { from: 'b', to: 'c' },
            ],
            target_states: ['a', 'b', 'c', 'orphan'], // orphan has no incident transition
        });
        const result = deriveGraphData(t, null);
        const ids = result.nodes.map((n) => n.id);
        expect(ids).toEqual(['a', 'b', 'c', 'orphan']); // alphabetical
    });

    test('alphabetical node ordering for stable a11y traversal', () => {
        const t = tool({
            transitions: [
                { from: 'zeta', to: 'alpha' },
                { from: 'alpha', to: 'mu' },
            ],
        });
        const result = deriveGraphData(t, null);
        expect(result.nodes.map((n) => n.id)).toEqual(['alpha', 'mu', 'zeta']);
    });

    test('self-loop transition gets stable id', () => {
        const t = tool({ transitions: [{ from: 'processing', to: 'processing' }] });
        const result = deriveGraphData(t, null);
        expect(result.edges).toHaveLength(1);
        expect(result.edges[0]!.id).toBe('processing__processing');
        expect(result.edges[0]!.from).toBe('processing');
        expect(result.edges[0]!.to).toBe('processing');
    });

    test('parallel transitions between same pair get disambiguator suffix', () => {
        const t = tool({
            transitions: [
                { from: 'a', to: 'b' },
                { from: 'a', to: 'b' }, // duplicate
                { from: 'a', to: 'b' }, // triplicate
            ],
        });
        const result = deriveGraphData(t, null);
        expect(result.edges.map((e) => e.id)).toEqual(['a__b', 'a__b__1', 'a__b__2']);
    });

    test('each transition carries the id derived from ITS OWN pair, in declaration order', () => {
        const t = tool({
            transitions: [
                { from: 'a', to: 'b' },
                { from: 'b', to: 'c', requires_reason: true },
                { from: 'a', to: 'b' }, // parallel to the first, declared after a different transition
            ],
        });
        const result = deriveGraphData(t, null);
        expect(result.edges.map((e) => [e.id, e.from, e.to, e.requiresReason])).toEqual([
            ['a__b', 'a', 'b', false],
            ['b__c', 'b', 'c', true],
            ['a__b__1', 'a', 'b', false],
        ]);
    });

    test('null currentStateValue → all emphasis classes are normal', () => {
        const t = tool({
            transitions: [
                { from: 'a', to: 'b' },
                { from: 'b', to: 'c' },
            ],
        });
        const result = deriveGraphData(t, null);
        for (const n of result.nodes) expect(n.emphasis).toBe('normal');
        for (const e of result.edges) expect(e.emphasis).toBe('normal');
        expect(result.nodes.every((n) => !n.isActive)).toBe(true);
    });
});
