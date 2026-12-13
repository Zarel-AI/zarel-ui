// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T099 / US4 — FlowRunHistory stories.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowRunHistory } from '../../src/list/flow-run-history';
import { setDefaultFlowsFetcher, type FlowsFetcher } from '../../src/fetchers/flows-fetcher';
import type { Flow } from '../../src/fetchers/schemas';
import type { FlowEdit, FlowRun } from '../../src/forms/types';

function withClient(Story: React.ComponentType): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}><Story /></QueryClientProvider>;
}

// Only `listRuns` is read by this component; the rest answer as `FlowsFetcher` declares, as the
// route would.
function fetcher(runs: ReadonlyArray<FlowRun>): FlowsFetcher {
    return {
        list: async () => ({ ok: true as const, value: [] }),
        get: async (name): ReturnType<FlowsFetcher['get']> => {
            throw new Error(`this story's fixture holds no flow to answer '${name}'`);
        },
        create: async (d: FlowEdit): Promise<Flow> => ({ ...d, i18n: {} }),
        update: async (_n: string, d: FlowEdit): Promise<Flow> => ({ ...d, i18n: {} }),
        delete: async () => undefined,
        listRuns: async () => runs,
    };
}

const ONE_RUN: FlowRun[] = [
    {
        id: 'run-1',
        flow_name: 'process_refund',
        status: 'completed',
        created_at: '2026-05-18T10:00:00Z',
        updated_at: '2026-05-18T10:00:05Z',
    },
];

const ONE_FAILED: FlowRun[] = [
    {
        id: 'run-2',
        flow_name: 'process_refund',
        status: 'failed',
        created_at: '2026-05-18T10:01:00Z',
        updated_at: '2026-05-18T10:01:02Z',
    },
];

const TEN_RUNS: FlowRun[] = Array.from({ length: 10 }, (_, i): FlowRun => ({
    id: `run-${i + 1}`,
    flow_name: 'process_refund',
    status: i % 5 === 4 ? 'failed' : 'completed',
    created_at: new Date(Date.now() - i * 60_000).toISOString(),
    updated_at: new Date(Date.now() - i * 60_000 + 5_000).toISOString(),
}));

const meta: Meta<typeof FlowRunHistory> = {
    title: 'Spec-044/Flows/FlowRunHistory',
    component: FlowRunHistory,
    decorators: [withClient],
};

export default meta;
type Story = StoryObj<typeof FlowRunHistory>;

export const Empty: Story = {
    args: { flow: 'process_refund' },
    render: (args) => {
        setDefaultFlowsFetcher(fetcher([]));
        return <FlowRunHistory {...args} />;
    },
};

export const OneRunCompleted: Story = {
    args: { flow: 'process_refund' },
    render: (args) => {
        setDefaultFlowsFetcher(fetcher(ONE_RUN));
        return <FlowRunHistory {...args} />;
    },
};

export const OneRunFailed: Story = {
    args: { flow: 'process_refund' },
    render: (args) => {
        setDefaultFlowsFetcher(fetcher(ONE_FAILED));
        return <FlowRunHistory {...args} />;
    },
};

export const TenRuns: Story = {
    args: { flow: 'process_refund' },
    render: (args) => {
        setDefaultFlowsFetcher(fetcher(TEN_RUNS));
        return <FlowRunHistory {...args} />;
    },
};
