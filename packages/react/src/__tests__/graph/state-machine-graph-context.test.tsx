// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T074 / US3 — state-machine-graph-context tests.
 *
 * Covers add/remove state, add/remove transition, layout state, and the
 * pure dagre auto-layout helper (deterministic same-input → same-output).
 */
import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
    StateMachineGraphProvider,
    useStateMachineGraph,
    computeDagreLayout,
} from '../../graph/state-machine-graph-context.js';
import type { StateEdit, TransitionEdit, StateMachineEdit, LocalizedContent } from '../../forms/types.js';

const SEED: StateMachineEdit = {
    entity_name: 'orders',
    field_name: 'status',
    states: [
        { name: 'submitted', i18n: { en: { label: 'Submitted' } } as LocalizedContent },
        { name: 'approved', i18n: { en: { label: 'Approved' } } as LocalizedContent },
    ],
    transitions: [
        { id: 'submitted__approved', from: 'submitted', to: 'approved' },
    ],
};

function wrap(initial: StateMachineEdit): React.FC<{ children: React.ReactNode }> {
    const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
        <StateMachineGraphProvider initial={initial}>{children}</StateMachineGraphProvider>
    );
    return Wrapper;
}

describe('state-machine-graph-context (T074)', () => {
    it('addState appends to the states list', () => {
        const { result } = renderHook(() => useStateMachineGraph(), { wrapper: wrap(SEED) });
        const fulfilled: StateEdit = { name: 'fulfilled', i18n: { en: { label: 'Fulfilled' } } as LocalizedContent };
        act(() => result.current.addState(fulfilled));
        expect(result.current.edit.states.map((s) => s.name)).toEqual(['submitted', 'approved', 'fulfilled']);
    });

    it('removeState drops the state AND any transitions referencing it', () => {
        const { result } = renderHook(() => useStateMachineGraph(), { wrapper: wrap(SEED) });
        act(() => result.current.removeState('approved'));
        expect(result.current.edit.states.map((s) => s.name)).toEqual(['submitted']);
        expect(result.current.edit.transitions).toEqual([]);
    });

    it('addTransition appends a new transition', () => {
        const { result } = renderHook(() => useStateMachineGraph(), { wrapper: wrap(SEED) });
        const newT: TransitionEdit = {
            id: 'approved__submitted',
            from: 'approved',
            to: 'submitted',
        };
        act(() => result.current.addTransition(newT));
        expect(result.current.edit.transitions).toHaveLength(2);
        // Cycles ARE allowed (data-model.md §4 invariant)
        expect(result.current.edit.transitions[1]!.id).toBe('approved__submitted');
    });

    it('removeTransition drops the transition by id', () => {
        const { result } = renderHook(() => useStateMachineGraph(), { wrapper: wrap(SEED) });
        act(() => result.current.removeTransition('submitted__approved'));
        expect(result.current.edit.transitions).toEqual([]);
    });

    it('setLayout records node coordinates', () => {
        const { result } = renderHook(() => useStateMachineGraph(), { wrapper: wrap(SEED) });
        act(() => result.current.setLayout({ nodes: { submitted: { x: 10, y: 20 } } }));
        expect(result.current.edit.layout?.nodes['submitted']).toEqual({ x: 10, y: 20 });
    });

    it('autoLayout produces deterministic positions for the same input', () => {
        const a = computeDagreLayout(SEED.states, SEED.transitions);
        const b = computeDagreLayout(SEED.states, SEED.transitions);
        expect(a).toEqual(b);
        expect(Object.keys(a.nodes)).toEqual(['submitted', 'approved']);
    });

    it('selection state is read/write through the context', () => {
        const { result } = renderHook(() => useStateMachineGraph(), { wrapper: wrap(SEED) });
        act(() => result.current.setSelection({ state: 'submitted' }));
        expect(result.current.selection.state).toBe('submitted');
        act(() => result.current.setSelection({ transitionId: 'submitted__approved' }));
        expect(result.current.selection.transitionId).toBe('submitted__approved');
    });
});
