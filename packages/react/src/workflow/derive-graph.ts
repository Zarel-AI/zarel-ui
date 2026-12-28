// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Pure derivation: catalog `UserVisibleTransitionTool` + record's current
 * state value → `{ nodes, edges }` consumed by the rendering layer.
 *
 * No React, no DOM, no fetch. Deterministic — same inputs always produce
 * the same outputs (alphabetical ordering, stable transition ids).
 */
import type { UserVisibleTransitionTool, Transition as SdkTransitionEdge } from '@zarel-ai/sdk';
import type { EmphasisClass, WorkflowStateNode, WorkflowTransitionEdge } from './types.js';

export interface DerivedGraph {
    readonly nodes: ReadonlyArray<WorkflowStateNode>;
    readonly edges: ReadonlyArray<WorkflowTransitionEdge>;
}

/**
 * Build the set of declared states for a `(entity, field)` machine.
 *
 * Order:
 *   1. Take the union of `from` and `to` across all transitions.
 *   2. Add any state in `target_states` that wasn't covered by step 1
 *      (defensive backstop — see catalog-shape.md).
 *   3. Sort alphabetically for stable a11y traversal.
 */
function deriveStates(tool: UserVisibleTransitionTool): string[] {
    const set = new Set<string>();
    for (const edge of tool.transitions) {
        set.add(edge.from);
        set.add(edge.to);
    }
    for (const s of tool.target_states) {
        set.add(s);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
}

/**
 * Compute reachability emphasis given an active state.
 *
 * - When `currentState` is null, every node and edge gets `'normal'` emphasis.
 * - When `currentState` is set:
 *   - The active node and one-hop targets get `'normal'`.
 *   - Every other node gets `'de-emphasized'`.
 *   - Transitions where `from === currentState` get `'emphasized'`.
 *   - All other transitions get `'de-emphasized'`.
 */
function computeEmphasis(
    states: ReadonlyArray<string>,
    edges: ReadonlyArray<SdkTransitionEdge>,
    currentState: string | null,
): {
    nodeEmphasis: Map<string, EmphasisClass>;
    edgeEmphasis: Map<string, EmphasisClass>;
} {
    const nodeEmphasis = new Map<string, EmphasisClass>();
    const edgeEmphasis = new Map<string, EmphasisClass>();

    if (currentState === null) {
        for (const s of states) nodeEmphasis.set(s, 'normal');
        for (const e of edges) edgeEmphasis.set(`${e.from}__${e.to}`, 'normal');
        return { nodeEmphasis, edgeEmphasis };
    }

    const reachableFromActive = new Set<string>([currentState]);
    for (const e of edges) {
        if (e.from === currentState) reachableFromActive.add(e.to);
    }
    for (const s of states) {
        nodeEmphasis.set(s, reachableFromActive.has(s) ? 'normal' : 'de-emphasized');
    }
    for (const e of edges) {
        const id = `${e.from}__${e.to}`;
        edgeEmphasis.set(id, e.from === currentState ? 'emphasized' : 'de-emphasized');
    }
    return { nodeEmphasis, edgeEmphasis };
}

/**
 * Stable transition id with parallel-edge disambiguation.
 *
 * Most catalogs declare at most one transition per `(from, to)` pair. If a
 * tenant ever declares parallel transitions, the second transition gets `__1`, the third
 * `__2`, etc., so the ids stay unique without requiring a structural change
 * to the catalog projection.
 *
 * Each id comes back WITH its transition rather than in a parallel array, so no caller
 * reads an id back by index.
 */
function withStableEdgeIds(
    edges: ReadonlyArray<SdkTransitionEdge>,
): Array<{ edge: SdkTransitionEdge; id: string }> {
    const counts = new Map<string, number>();
    return edges.map((edge) => {
        const base = `${edge.from}__${edge.to}`;
        const count = counts.get(base) ?? 0;
        counts.set(base, count + 1);
        return { edge, id: count === 0 ? base : `${base}__${count}` };
    });
}

export function deriveGraphData(
    tool: UserVisibleTransitionTool,
    currentStateValue: string | null,
): DerivedGraph {
    const states = deriveStates(tool);
    const declaredStateSet = new Set(states);
    // Per data-model.md derivation rule 3.iii: when the record's current state
    // does NOT match any declared state, treat it as null so the graph still
    // renders the static structure cleanly.
    const currentState = currentStateValue !== null && declaredStateSet.has(currentStateValue)
        ? currentStateValue
        : null;
    const { nodeEmphasis, edgeEmphasis } = computeEmphasis(states, tool.transitions, currentState);

    const nodes: WorkflowStateNode[] = states.map((state) => ({
        id: state,
        label: state,
        isActive: state === currentState,
        emphasis: nodeEmphasis.get(state) ?? 'normal',
    }));

    // Transition emphasis is keyed by the *base* `${from}__${to}` pair, NOT the
    // disambiguated id from `withStableEdgeIds`. Parallel transitions between the
    // same `(from, to)` always share identical emphasis (it's a function of
    // `from === currentState`), so last-write-wins on the same map key is
    // safe and intentional. If you change one id scheme, change both.
    const edges: WorkflowTransitionEdge[] = withStableEdgeIds(tool.transitions).map(({ edge, id }) => ({
        id,
        from: edge.from,
        to: edge.to,
        emphasis: edgeEmphasis.get(`${edge.from}__${edge.to}`) ?? 'normal',
        requiresReason: edge.requires_reason ?? false,
    }));

    return { nodes, edges };
}
