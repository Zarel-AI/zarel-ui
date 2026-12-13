// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T098 / US4 — FlowForm stories.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowForm } from '../../src/forms/flow-form';
import { setDefaultFlowsFetcher, type FlowsFetcher } from '../../src/fetchers/flows-fetcher';
import type { Flow } from '../../src/fetchers/schemas';
import type { FlowEdit } from '../../src/forms/types';

function withClient(Story: React.ComponentType): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}><Story /></QueryClientProvider>;
}

const ONE_STEP: Flow = {
    name: 'process_refund',
    i18n: {
        en: { label: 'Process Refund', description: 'Refund a customer order' },
        es: { label: 'Procesar Reembolso', description: 'Reembolsar un pedido del cliente' },
    },
    trigger: { type: 'conversational', intent: 'The user wants a refund for an order', inputs: [{ name: 'order_id', type: 'string', required: true }] },
    steps: [
        { name: 'validate', capability: 'validate_refund', input: { order: '{{trigger.payload.order_id}}' } },
    ],
};

const FIVE_STEPS: Flow = {
    ...ONE_STEP,
    name: 'complex_flow',
    trigger: { type: 'headless' },
    steps: [
        { name: 'collect_inputs', capability: 'query_case', input: {}, output_key: 'case' },
        { name: 'classify', capability: 'classify_case', depends_on: ['collect_inputs'], input: { case: '{{case}}' }, output_key: 'class' },
        { name: 'lookup_policy', capability: 'query_policy', depends_on: ['classify'], input: { class: '{{class}}' } },
        { name: 'apply_decision', capability: 'apply_decision', depends_on: ['lookup_policy'], input: {}, on_error: { action: 'abort_flow' } },
        { name: 'notify', capability: 'notify_customer', depends_on: ['apply_decision'], condition: 'class != "spam"', input: {} },
    ],
    on_completion: [{ name: 'done' }],
};

// The fetcher answers a `Result`, as `FlowsFetcher` declares, and a save answers the flow as the
// route would: the declaration with its labels.
function fetcher(initial?: Flow): FlowsFetcher {
    return {
        list: async () => ({ ok: true as const, value: initial ? [initial] : [] }),
        get: async () => ({ ok: true as const, value: initial ?? ONE_STEP }),
        create: async (d: FlowEdit): Promise<Flow> => ({ ...d, i18n: {} }),
        update: async (_n: string, d: FlowEdit): Promise<Flow> => ({ ...d, i18n: initial?.i18n ?? {} }),
        delete: async () => undefined,
        listRuns: async () => [],
    };
}

const meta: Meta<typeof FlowForm> = {
    title: 'Spec-044/Flows/FlowForm',
    component: FlowForm,
    decorators: [withClient],
};

export default meta;
type Story = StoryObj<typeof FlowForm>;

export const CreateMode: Story = {
    args: {},
    render: (args) => {
        setDefaultFlowsFetcher(fetcher());
        return <FlowForm {...args} />;
    },
};

export const EditModeOneStep: Story = {
    args: { flow: 'process_refund' },
    render: (args) => {
        setDefaultFlowsFetcher(fetcher(ONE_STEP));
        return <FlowForm {...args} />;
    },
};

export const EditModeFiveSteps: Story = {
    args: { flow: 'complex_flow' },
    render: (args) => {
        setDefaultFlowsFetcher(fetcher(FIVE_STEPS));
        return <FlowForm {...args} />;
    },
};
