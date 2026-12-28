// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * StateMachine graph context.
 *
 * Holds the editable in-memory model: states + transitions + a layout
 * record (locale-agnostic node positions persisted as `i18n.layout`).
 * Selection state is local. Cycles ARE allowed (state machines support
 * A→B→A).
 */
import * as React from 'react';
import dagre from '@dagrejs/dagre';
import type {
    StateEdit,
    StateMachineEdit,
    StateMachineLayout,
    TransitionEdit,
} from '../forms/types.js';

const DEFAULT_NODE_WIDTH = 160;
const DEFAULT_NODE_HEIGHT = 56;

export interface StateMachineGraphContextValue {
    readonly edit: StateMachineEdit;
    readonly setEdit: React.Dispatch<React.SetStateAction<StateMachineEdit>>;
    readonly selection: { state?: string; transitionId?: string };
    readonly setSelection: React.Dispatch<React.SetStateAction<{ state?: string; transitionId?: string }>>;
    readonly addState: (state: StateEdit) => void;
    readonly removeState: (name: string) => void;
    readonly addTransition: (transition: TransitionEdit) => void;
    readonly removeTransition: (id: string) => void;
    readonly setLayout: (layout: StateMachineLayout) => void;
    readonly autoLayout: () => StateMachineLayout;
}

const StateMachineGraphContext = React.createContext<StateMachineGraphContextValue | undefined>(undefined);

export function useStateMachineGraph(): StateMachineGraphContextValue {
    const ctx = React.useContext(StateMachineGraphContext);
    if (!ctx) throw new Error('useStateMachineGraph must be inside <StateMachineGraphProvider>');
    return ctx;
}

export interface StateMachineGraphProviderProps {
    readonly initial: StateMachineEdit;
    readonly children: React.ReactNode;
}

function isLaidOut(node: unknown): node is { x: number; y: number } {
    return typeof node === 'object' && node !== null
        && 'x' in node && typeof node.x === 'number'
        && 'y' in node && typeof node.y === 'number';
}

/**
 * Pure dagre auto-layout helper. Deterministic — same input → same output
 * (important for snapshot stability when no operator-saved layout exists).
 */
export function computeDagreLayout(
    states: ReadonlyArray<StateEdit>,
    transitions: ReadonlyArray<TransitionEdit>,
): StateMachineLayout {
    const g = new dagre.graphlib.Graph();
    g.setGraph({ rankdir: 'LR', ranksep: 60, nodesep: 40 });
    g.setDefaultEdgeLabel(() => ({}));
    for (const s of states) {
        g.setNode(s.name, { width: DEFAULT_NODE_WIDTH, height: DEFAULT_NODE_HEIGHT });
    }
    for (const t of transitions) {
        g.setEdge(t.from, t.to);
    }
    dagre.layout(g);
    const nodes: Record<string, { x: number; y: number }> = {};
    for (const s of states) {
        // dagre 3 ships `@dagrejs/graphlib` with no declarations, so `g.node()` is `any`: read it as `unknown`.
        const n: unknown = g.node(s.name);
        if (isLaidOut(n)) nodes[s.name] = { x: n.x - DEFAULT_NODE_WIDTH / 2, y: n.y - DEFAULT_NODE_HEIGHT / 2 };
    }
    return { nodes };
}

export function StateMachineGraphProvider(props: StateMachineGraphProviderProps): React.ReactElement {
    const [edit, setEdit] = React.useState<StateMachineEdit>(props.initial);
    const [selection, setSelection] = React.useState<{ state?: string; transitionId?: string }>({});

    const addState = React.useCallback((state: StateEdit) => {
        setEdit((cur) => ({ ...cur, states: [...cur.states, state] }));
    }, []);

    const removeState = React.useCallback((name: string) => {
        setEdit((cur) => ({
            ...cur,
            states: cur.states.filter((s) => s.name !== name),
            transitions: cur.transitions.filter((t) => t.from !== name && t.to !== name),
            layout: cur.layout ? { nodes: Object.fromEntries(Object.entries(cur.layout.nodes).filter(([k]) => k !== name)) } : cur.layout,
        }));
    }, []);

    const addTransition = React.useCallback((transition: TransitionEdit) => {
        setEdit((cur) => ({ ...cur, transitions: [...cur.transitions, transition] }));
    }, []);

    const removeTransition = React.useCallback((id: string) => {
        setEdit((cur) => ({ ...cur, transitions: cur.transitions.filter((t) => t.id !== id) }));
    }, []);

    const setLayout = React.useCallback((layout: StateMachineLayout) => {
        setEdit((cur) => ({ ...cur, layout }));
    }, []);

    const autoLayout = React.useCallback((): StateMachineLayout => {
        return computeDagreLayout(edit.states, edit.transitions);
    }, [edit.states, edit.transitions]);

    const value = React.useMemo<StateMachineGraphContextValue>(
        () => ({
            edit,
            setEdit,
            selection,
            setSelection,
            addState,
            removeState,
            addTransition,
            removeTransition,
            setLayout,
            autoLayout,
        }),
        [edit, selection, addState, removeState, addTransition, removeTransition, setLayout, autoLayout],
    );

    return (
        <StateMachineGraphContext.Provider value={value}>{props.children}</StateMachineGraphContext.Provider>
    );
}
