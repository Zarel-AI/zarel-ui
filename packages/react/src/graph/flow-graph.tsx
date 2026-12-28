// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <FlowGraph>.
 *
 * A flow's steps drawn as the graph the package already draws for a state machine: each step a
 * node, each `depends_on` an edge from the step it waits for to the step that waits. It composes
 * <StateMachineViewer> rather than a second canvas, so both graphs look and behave alike, and it is
 * read-only: a flow's order is its dependencies, edited in the form.
 */
import * as React from 'react';
import type { StateMachineEdit } from '../forms/types.js';
import { StateMachineViewer } from './state-machine-viewer.js';

/** The part of a step the graph reads. A `Flow`'s steps and a `FlowEdit`'s both satisfy it. */
export interface FlowGraphStep {
    readonly name: string;
    readonly depends_on?: ReadonlyArray<string> | undefined;
}

export interface FlowGraphProps {
    readonly flow: string;
    readonly steps: ReadonlyArray<FlowGraphStep>;
    readonly onSelectStep?: (stepName: string) => void;
}

/**
 * The steps as the viewer's model. A dependency naming no step of the flow is left out (the route
 * refuses it, and a draft being typed holds one for a moment); a step with no name yet has no node.
 */
export function flowGraphModel(flow: string, steps: ReadonlyArray<FlowGraphStep>): StateMachineEdit {
    const named = steps.filter((s) => s.name !== '');
    const names = new Set(named.map((s) => s.name));
    return {
        entity_name: flow,
        field_name: 'steps',
        states: named.map((s) => ({ name: s.name, i18n: {} })),
        transitions: named.flatMap((s) =>
            (s.depends_on ?? [])
                .filter((dep) => names.has(dep))
                .map((dep) => ({ id: `${dep}__${s.name}`, from: dep, to: s.name })),
        ),
    };
}

export function FlowGraph({ flow, steps, onSelectStep }: FlowGraphProps): React.ReactElement {
    const model = React.useMemo(() => flowGraphModel(flow, steps), [flow, steps]);
    // The viewer seeds its model once, so a changed step list remounts it.
    const key = React.useMemo(() => JSON.stringify([model.states.map((s) => s.name), model.transitions.map((t) => t.id)]), [model]);
    return (
        <div data-testid={`flow-graph-${flow}`}>
            <StateMachineViewer
                key={key}
                entity={flow}
                field="steps"
                value={model}
                readOnly
                {...(onSelectStep !== undefined ? { onSelectState: onSelectStep } : {})}
            />
        </div>
    );
}
