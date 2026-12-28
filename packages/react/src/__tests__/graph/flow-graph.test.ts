// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A flow's steps as the model the state-machine graph draws: a node per step, a link per dependency.
 */
import { describe, it, expect } from 'vitest';
import { flowGraphModel } from '../../graph/flow-graph.js';

describe('flowGraphModel', () => {
    it('makes a node of every step and a link from each dependency to its dependent', () => {
        const m = flowGraphModel('onboard', [
            { name: 'a' },
            { name: 'b', depends_on: ['a'] },
            { name: 'c', depends_on: ['a', 'b'] },
        ]);
        expect(m.states.map((s) => s.name)).toEqual(['a', 'b', 'c']);
        expect(m.transitions.map((t) => [t.from, t.to])).toEqual([['a', 'b'], ['a', 'c'], ['b', 'c']]);
    });

    it('leaves out a dependency naming no step and a step with no name yet', () => {
        const m = flowGraphModel('f', [{ name: '' }, { name: 'a', depends_on: ['ghost'] }]);
        expect(m.states.map((s) => s.name)).toEqual(['a']);
        expect(m.transitions).toEqual([]);
    });
});
