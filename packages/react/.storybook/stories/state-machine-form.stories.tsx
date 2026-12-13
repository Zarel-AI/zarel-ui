// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T084 / US3 — StateMachineForm stories.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StateMachineForm } from '../../src/forms/state-machine-form';
import type { StateMachineEdit, LocalizedContent } from '../../src/forms/types';

function withClient(Story: React.ComponentType): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}><Story /></QueryClientProvider>;
}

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

const meta: Meta<typeof StateMachineForm> = {
    title: 'Spec-044/State Machines/StateMachineForm',
    component: StateMachineForm,
    decorators: [withClient],
};

export default meta;
type Story = StoryObj<typeof StateMachineForm>;

export const AddState: Story = {
    args: {
        entity: 'orders',
        field: 'status',
        initialValue: SEED,
        submitFn: async (v) => v,
    },
};

export const AddTransition: Story = {
    args: {
        entity: 'orders',
        field: 'status',
        initialValue: {
            ...SEED,
            states: [
                ...SEED.states,
                { name: 'fulfilled', i18n: { en: { label: 'Fulfilled' } } as LocalizedContent },
            ],
        },
        submitFn: async (v) => v,
    },
};

export const DeleteRefused_InFlightRecord: Story = {
    args: {
        entity: 'orders',
        field: 'status',
        initialValue: SEED,
        submitFn: async (v) => v,
        canDeleteState: () => false,
    },
};
