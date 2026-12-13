// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T083 / US3 — StateMachineViewer stories.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { StateMachineViewer } from '../../src/graph/state-machine-viewer';
import type { StateMachineEdit, LocalizedContent } from '../../src/forms/types';

function linear(states: ReadonlyArray<string>): StateMachineEdit {
    return {
        entity_name: 'orders',
        field_name: 'status',
        states: states.map((name) => ({ name, i18n: { en: { label: name } } as LocalizedContent })),
        // One transition per state that has a successor; the last state has none.
        transitions: states.flatMap((from, i) => {
            const to = states[i + 1];
            return to === undefined ? [] : [{ id: `${from}__${to}`, from, to }];
        }),
    };
}

const LINEAR_4: StateMachineEdit = linear(['submitted', 'approved', 'fulfilled', 'delivered']);
const WITH_CYCLE: StateMachineEdit = {
    ...LINEAR_4,
    transitions: [
        ...LINEAR_4.transitions,
        { id: 'fulfilled__submitted', from: 'fulfilled', to: 'submitted' },
    ],
};

const LARGE: StateMachineEdit = linear(Array.from({ length: 20 }, (_, i) => `state_${i}`));

const WITH_LAYOUT: StateMachineEdit = {
    ...LINEAR_4,
    layout: {
        nodes: {
            submitted: { x: 0, y: 0 },
            approved: { x: 200, y: 0 },
            fulfilled: { x: 400, y: 0 },
            delivered: { x: 600, y: 0 },
        },
    },
};

const meta: Meta<typeof StateMachineViewer> = {
    title: 'Spec-044/State Machines/StateMachineViewer',
    component: StateMachineViewer,
};

export default meta;
type Story = StoryObj<typeof StateMachineViewer>;

export const LinearGraph: Story = {
    args: { entity: 'orders', field: 'status', value: LINEAR_4, readOnly: false },
};

export const WithCycle_AtoBtoA: Story = {
    args: { entity: 'orders', field: 'status', value: WITH_CYCLE, readOnly: false },
};

export const LargeGraph_20States: Story = {
    args: { entity: 'orders', field: 'status', value: LARGE, readOnly: false },
};

export const ReadOnly: Story = {
    args: { entity: 'orders', field: 'status', value: LINEAR_4, readOnly: true },
};

export const EditableNoLayout: Story = {
    args: { entity: 'orders', field: 'status', value: LINEAR_4, readOnly: false },
};

export const EditableWithPersistedLayout: Story = {
    args: { entity: 'orders', field: 'status', value: WITH_LAYOUT, readOnly: false },
};
