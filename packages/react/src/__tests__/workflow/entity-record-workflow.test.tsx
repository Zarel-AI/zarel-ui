// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T039 — <EntityRecordWorkflow> coverage (US3).

import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityRecordWorkflow } from '../../workflow/entity-record-workflow.js';
import {
    RenderEnv,
    buildCatalogWithTransitions,
    installMockRecordsFetcher,
    makeTransitionTool,
    uninstallMockFetchers,
} from './test-helpers.js';

vi.mock('@xyflow/react/dist/style.css', () => ({}));
vi.mock('../../workflow/graph-canvas.js', () => ({
    GraphCanvas: ({ nodes }: { nodes: ReadonlyArray<{ id: string }> }): React.JSX.Element => (
        <div data-testid="graph-canvas-mock">
            {nodes.map((n) => <span key={n.id}>{n.id}</span>)}
        </div>
    ),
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

const ordersPaymentStatus = makeTransitionTool({
    entity_name: 'orders',
    field_name: 'payment_status',
    transitions: [
        { from: 'pending', to: 'paid' },
        { from: 'pending', to: 'refunded' },
    ],
});

function dualMachineCatalog(): UserToolCatalog {
    return buildCatalogWithTransitions([ordersStatus, ordersPaymentStatus]);
}

describe('<EntityRecordWorkflow> (US3)', () => {
    test('field supplied → forwards to <WorkflowGraph> with no subheader (single graph)', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        render(
            <RenderEnv catalog={dualMachineCatalog()} entity="orders">
                <EntityRecordWorkflow entity="orders" recordId={42} field="status" />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        // No stacked container, no subheader
        expect(screen.queryByTestId('entity-record-workflow-stack')).not.toBeInTheDocument();
    });

    test('field omitted + 2 fields → 2 stacked graphs with subheaders', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved', payment_status: 'paid' } });
        render(
            <RenderEnv catalog={dualMachineCatalog()} entity="orders">
                <EntityRecordWorkflow entity="orders" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('entity-record-workflow-stack')).toBeInTheDocument());
        expect(screen.getByTestId('entity-record-workflow-field-status')).toBeInTheDocument();
        expect(screen.getByTestId('entity-record-workflow-field-payment_status')).toBeInTheDocument();
        // Subheaders contain the field names
        expect(screen.getByText('status')).toBeInTheDocument();
        expect(screen.getByText('payment_status')).toBeInTheDocument();
    });

    test('field omitted + 1 field → single graph WITHOUT subheader', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const single = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={single} entity="orders">
                <EntityRecordWorkflow entity="orders" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        // No stacked container
        expect(screen.queryByTestId('entity-record-workflow-stack')).not.toBeInTheDocument();
        // No subheader for status
        expect(screen.queryByTestId('entity-record-workflow-field-status')).not.toBeInTheDocument();
    });

    test('field omitted + 0 fields → empty-state renders once (not stacked)', () => {
        const empty = buildCatalogWithTransitions([]);
        render(
            <RenderEnv catalog={empty} entity="orders">
                <EntityRecordWorkflow entity="orders" recordId={42} />
            </RenderEnv>,
        );
        // Single empty-state, no stacking
        expect(screen.getByTestId('workflow-graph-empty')).toBeInTheDocument();
        expect(screen.queryByTestId('entity-record-workflow-stack')).not.toBeInTheDocument();
    });

    test('missing recordId → throws clear dev error', () => {
        // Suppress the React error boundary warn
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => {
            render(
                <RenderEnv catalog={dualMachineCatalog()} entity="orders">
                    {/* @ts-expect-error testing the runtime guard */}
                    <EntityRecordWorkflow entity="orders" recordId={null} />
                </RenderEnv>,
            );
        }).toThrow(/requires a non-null `recordId`/);
        errorSpy.mockRestore();
    });
});
