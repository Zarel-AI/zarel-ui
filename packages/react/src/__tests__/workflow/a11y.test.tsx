// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T051 — a11y coverage.

import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { GraphTextAlternative } from '../../workflow/a11y/graph-text-alternative.js';
import {
    RenderEnv,
    buildCatalogWithTransitions,
    installMockRecordsFetcher,
    makeTransitionTool,
    stateNodeProps,
    uninstallMockFetchers,
} from './test-helpers.js';

vi.mock('@xyflow/react/dist/style.css', () => ({}));
vi.mock('@xyflow/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@xyflow/react');
    return {
        ...actual,
        Handle: (): null => null,
        Position: { Top: 'top', Bottom: 'bottom', Left: 'left', Right: 'right' },
    };
});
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
        { from: 'shipped', to: 'delivered' },
    ],
});

describe('A11y (FR-E01..E04)', () => {
    test('hidden text-alternative table is present and contains every state and transition', async () => {
        installMockRecordsFetcher();
        const { WorkflowGraph } = await import('../../workflow/workflow-graph.js');
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        // The hidden region exists
        expect(screen.getByRole('region', { name: /workflow graph text alternative/i })).toBeInTheDocument();
        // Every state appears as a row header in the states table
        expect(screen.getByRole('rowheader', { name: 'requested' })).toBeInTheDocument();
        expect(screen.getByRole('rowheader', { name: 'approved' })).toBeInTheDocument();
        expect(screen.getByRole('rowheader', { name: 'shipped' })).toBeInTheDocument();
        expect(screen.getByRole('rowheader', { name: 'delivered' })).toBeInTheDocument();
    });

    test('active state row in the states table has aria-current="true"', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const { WorkflowGraph } = await import('../../workflow/workflow-graph.js');
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        // Find the row containing "approved" — its tr should have aria-current="true"
        const activeRowHeader = await screen.findByRole('rowheader', { name: /approved/i });
        const activeRow = activeRowHeader.closest('tr');
        await waitFor(() => expect(activeRow).toHaveAttribute('aria-current', 'true'));
    });

    test('GraphTextAlternative component renders both state and transition tables with correct structure', () => {
        render(
            <GraphTextAlternative
                nodes={[
                    { id: 'a', label: 'a', isActive: true, emphasis: 'normal' },
                    { id: 'b', label: 'b', isActive: false, emphasis: 'normal' },
                ]}
                edges={[
                    { id: 'a__b', from: 'a', to: 'b', emphasis: 'emphasized', requiresReason: false },
                ]}
                currentState="a"
            />,
        );
        // 2 tables (states + transitions)
        const tables = screen.getAllByRole('table');
        expect(tables).toHaveLength(2);
        // The "currently at: a" prose appears
        expect(screen.getByText(/Currently at:\s*a/i)).toBeInTheDocument();
        // The active row carries aria-current
        const activeRow = screen.getByRole('rowheader', { name: /a/i }).closest('tr');
        expect(activeRow).toHaveAttribute('aria-current', 'true');
    });

    test('StateNode is keyboard-focusable when onActivate is supplied (role=button, tabIndex=0)', async () => {
        const { StateNode } = await import('../../workflow/nodes/state-node.js');
        render(<StateNode {...stateNodeProps({
            label: 'approved',
            isActive: false,
            emphasis: 'normal',
            onActivate: () => {},
        })} />);
        const node = screen.getByTestId('workflow-state-node-approved');
        expect(node).toHaveAttribute('role', 'button');
        expect(node).toHaveAttribute('tabIndex', '0');
    });

    test('StateNode is NOT focusable when onActivate is absent', async () => {
        const { StateNode } = await import('../../workflow/nodes/state-node.js');
        render(<StateNode {...stateNodeProps({
            label: 'approved',
            isActive: false,
            emphasis: 'normal',
        })} />);
        const node = screen.getByTestId('workflow-state-node-approved');
        expect(node).not.toHaveAttribute('role', 'button');
        expect(node).not.toHaveAttribute('tabIndex');
    });
});
