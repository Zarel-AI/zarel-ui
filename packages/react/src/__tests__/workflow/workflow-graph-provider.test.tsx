// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T049 — <WorkflowGraphProvider> + useWorkflowGraph compound API.

import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import {
    WorkflowGraphProvider,
    useWorkflowGraph,
} from '../../workflow/workflow-graph-provider.js';
import {
    RenderEnv,
    buildCatalogWithTransitions,
    installMockRecordsFetcher,
    makeTransitionTool,
    uninstallMockFetchers,
} from './test-helpers.js';

vi.mock('@xyflow/react/dist/style.css', () => ({}));
vi.mock('../../workflow/graph-canvas.js', () => ({
    GraphCanvas: (): React.JSX.Element => <div data-testid="graph-canvas-mock" />,
    default: (): React.JSX.Element => <div />,
}));

afterEach(() => {
    uninstallMockFetchers();
});

const ordersStatus = makeTransitionTool({
    entity_name: 'orders',
    field_name: 'status',
    transitions: [
        { from: 'requested', to: 'approved' },
        { from: 'approved', to: 'shipped' },
    ],
});

function ProbeChild(): React.ReactElement {
    const data = useWorkflowGraph();
    return (
        <div>
            <div data-testid="probe-node-count">{data.nodes.length}</div>
            <div data-testid="probe-edge-count">{data.edges.length}</div>
            <div data-testid="probe-current-state">{data.currentState ?? 'NULL'}</div>
            <div data-testid="probe-loading">{String(data.isLoading)}</div>
            <div data-testid="probe-error">{String(data.isError)}</div>
        </div>
    );
}

describe('<WorkflowGraphProvider> + useWorkflowGraph()', () => {
    test('useWorkflowGraph returns nodes/transitions matching what the drop-in renders', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraphProvider entity="orders" field="status" recordId={42}>
                    <ProbeChild />
                </WorkflowGraphProvider>
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('probe-node-count').textContent).toBe('3'));
        expect(screen.getByTestId('probe-edge-count').textContent).toBe('2');
        await waitFor(() => expect(screen.getByTestId('probe-current-state').textContent).toBe('approved'));
    });

    test('useWorkflowGraph called outside provider throws clear dev error', () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        function NakedChild(): React.ReactElement {
            useWorkflowGraph();
            return <div />;
        }
        expect(() => render(<NakedChild />)).toThrow(/useWorkflowGraph/);
        errorSpy.mockRestore();
    });

    test('currentState reflects record value when recordId supplied; null otherwise', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        const { rerender } = render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraphProvider entity="orders" field="status" recordId={42}>
                    <ProbeChild />
                </WorkflowGraphProvider>
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('probe-current-state').textContent).toBe('approved'));

        rerender(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraphProvider entity="orders" field="status">
                    <ProbeChild />
                </WorkflowGraphProvider>
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('probe-current-state').textContent).toBe('NULL'));
    });

    test('drop-in + compound mounted side-by-side share the same data layer', async () => {
        // Both consume the same provider data (single fetch). The records
        // fetcher mock counts how many times .get is called.
        const fetcher = installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const { WorkflowGraph } = await import('../../workflow/workflow-graph.js');
        const catalog = buildCatalogWithTransitions([ordersStatus]);

        render(
            <RenderEnv catalog={catalog} entity="orders">
                {/* Drop-in instance */}
                <WorkflowGraph entity="orders" field="status" recordId={42} />
                {/* Compound instance */}
                <WorkflowGraphProvider entity="orders" field="status" recordId={42}>
                    <ProbeChild />
                </WorkflowGraphProvider>
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('probe-current-state').textContent).toBe('approved'));
        // react-query dedupes identical (queryKey) queries — only one fetch
        // is issued for ['records', 'orders', 42].
        expect(fetcher.get).toHaveBeenCalledTimes(1);
    });
});
