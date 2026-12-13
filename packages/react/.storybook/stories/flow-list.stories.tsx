// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T097 / US4 — FlowList stories.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowList } from '../../src/list/flow-list';
import { setDefaultFlowsFetcher, type FlowsFetcher } from '../../src/fetchers/flows-fetcher';
import type { Flow } from '../../src/fetchers/schemas';
import type { FlowEdit, FlowRun } from '../../src/forms/types';

function withClient(Story: React.ComponentType): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}><Story /></QueryClientProvider>;
}

const HEADLESS = { type: 'headless' } as const;

const THREE: ReadonlyArray<Flow> = [
    {
        name: 'process_refund',
        i18n: { en: { label: 'Process Refund' }, es: { label: 'Procesar Reembolso' } },
        trigger: HEADLESS,
        steps: [
            { name: 'validate', capability: 'tool.validate', input: {} },
            { name: 'execute', capability: 'tool.refund', input: {} },
        ],
    },
    {
        name: 'notify_overdue',
        i18n: { en: { label: 'Notify Overdue Orders' }, es: { label: 'Notificar Pedidos Vencidos' } },
        trigger: HEADLESS,
        steps: [{ name: 'lookup', capability: 'tool.query', input: {} }],
    },
    {
        name: 'reconcile_books',
        i18n: { en: { label: 'Reconcile Books' } },
        trigger: HEADLESS,
        steps: [
            { name: 'fetch_transactions', capability: 'tool.query', input: {} },
            { name: 'apply_rules', capability: 'llm.complete', input: {} },
            { name: 'commit', capability: 'tool.commit', input: {} },
        ],
    },
];

const meta: Meta<typeof FlowList> = {
    title: 'Spec-044/Flows/FlowList',
    component: FlowList,
    decorators: [withClient],
};

export default meta;
type Story = StoryObj<typeof FlowList>;

// The fetcher answers a `Result`, as `FlowsFetcher` declares, and a save answers the flow as the
// route would: the declaration with its labels.
function fetcher(flows: ReadonlyArray<Flow>, runs: ReadonlyArray<FlowRun> = []): FlowsFetcher {
    return {
        list: async () => ({ ok: true as const, value: flows }),
        get: async (name): ReturnType<FlowsFetcher['get']> => {
            const flow = flows.find((f) => f.name === name) ?? flows[0];
            if (flow === undefined) throw new Error(`this story's fixture holds no flow to answer '${name}'`);
            return { ok: true as const, value: flow };
        },
        create: async (d: FlowEdit): Promise<Flow> => ({ ...d, i18n: {} }),
        update: async (_n: string, d: FlowEdit): Promise<Flow> => ({ ...d, i18n: {} }),
        delete: async () => undefined,
        listRuns: async () => runs,
    };
}

export const Empty: Story = {
    render: (args) => {
        setDefaultFlowsFetcher(fetcher([]));
        return <FlowList {...args} />;
    },
};

export const ThreeFlows: Story = {
    render: (args) => {
        setDefaultFlowsFetcher(fetcher(THREE));
        return <FlowList {...args} />;
    },
};

export const OneFlowFailedLastRun: Story = {
    render: (args) => {
        // The list itself doesn't render run status — that's FlowRunHistory's job.
        // Story is here for visual parity with the spec; the failed-run state shows up
        // in the FlowRunHistory story.
        setDefaultFlowsFetcher(fetcher(THREE.slice(0, 1)));
        return <FlowList {...args} />;
    },
};
