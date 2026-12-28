// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T045 — click callbacks (US4).
//
// Asserts onStateClick / onTransitionClick fire on mouse + keyboard activation,
// that absent callbacks make nodes/transitions non-focusable, and that
// <EntityRecordWorkflow> prepends `field` to the callback signature.

import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StateNode, type StateNodeData } from '../../workflow/nodes/state-node.js';
import { EntityRecordWorkflow } from '../../workflow/entity-record-workflow.js';
import {
    RenderEnv,
    buildCatalogWithTransitions,
    installMockRecordsFetcher,
    makeTransitionTool,
    stateNodeProps,
    uninstallMockFetchers,
} from './test-helpers.js';

vi.mock('@xyflow/react/dist/style.css', () => ({}));

// Mock @xyflow/react's Handle so StateNode can render without a ReactFlowProvider
// in a unit test context. The mock is a no-op span.
vi.mock('@xyflow/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@xyflow/react');
    return {
        ...actual,
        Handle: (): null => null,
        Position: { Top: 'top', Bottom: 'bottom', Left: 'left', Right: 'right' },
    };
});

// Use a mock GraphCanvas that exposes the data props as DOM attributes
// so we can verify the plumbing.
vi.mock('../../workflow/graph-canvas.js', () => ({
    GraphCanvas: (props: {
        nodes: ReadonlyArray<{ id: string }>;
        edges: ReadonlyArray<{ id: string; from: string; to: string }>;
        onStateClick?: (s: string) => void;
        onTransitionClick?: (e: { from: string; to: string }) => void;
    }): React.JSX.Element => (
        <div data-testid="graph-canvas-mock">
            <div data-testid="state-click-wired" data-wired={props.onStateClick ? 'true' : 'false'} />
            <div data-testid="transition-click-wired" data-wired={props.onTransitionClick ? 'true' : 'false'} />
            {props.nodes.map((n) => (
                <button
                    key={n.id}
                    data-testid={`node-button-${n.id}`}
                    onClick={() => props.onStateClick?.(n.id)}
                >
                    {n.id}
                </button>
            ))}
            {props.edges.map((e) => (
                <button
                    key={e.id}
                    data-testid={`edge-button-${e.id}`}
                    onClick={() => props.onTransitionClick?.({ from: e.from, to: e.to })}
                >
                    {e.id}
                </button>
            ))}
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

const ordersDeliveryStatus = makeTransitionTool({
    entity_name: 'orders',
    field_name: 'delivery_status',
    transitions: [{ from: 'packed', to: 'delivered' }],
});

describe('Click callbacks (US4)', () => {
    test('onStateClick fires once with state name on mouse click', async () => {
        installMockRecordsFetcher();
        const onStateClick = vi.fn();
        const { WorkflowGraph } = await import('../../workflow/workflow-graph.js');
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" onStateClick={onStateClick} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        const user = userEvent.setup();
        await user.click(screen.getByTestId('node-button-approved'));
        expect(onStateClick).toHaveBeenCalledTimes(1);
        expect(onStateClick).toHaveBeenCalledWith('approved');
    });

    test('StateNode component fires onActivate on Enter and Space', async () => {
        const onActivate = vi.fn();
        const data: StateNodeData = {
            label: 'approved',
            isActive: false,
            emphasis: 'normal',
            onActivate,
        };
        // StateNode is a React Flow custom node — we render it standalone with
        // minimum viable NodeProps shape. The component reads only `id` + `data`.
        render(<StateNode {...stateNodeProps(data)} />);
        const node = screen.getByTestId('workflow-state-node-approved');
        const user = userEvent.setup();
        await user.click(node);
        expect(onActivate).toHaveBeenCalledTimes(1);
        expect(onActivate).toHaveBeenCalledWith('approved');
        node.focus();
        await user.keyboard('{Enter}');
        expect(onActivate).toHaveBeenCalledTimes(2);
        await user.keyboard(' ');
        expect(onActivate).toHaveBeenCalledTimes(3);
    });

    test('absent onActivate → StateNode is NOT in tab order, no role=button', () => {
        const data: StateNodeData = {
            label: 'approved',
            isActive: false,
            emphasis: 'normal',
            // onActivate intentionally omitted
        };
        render(<StateNode {...stateNodeProps(data)} />);
        const node = screen.getByTestId('workflow-state-node-approved');
        expect(node).not.toHaveAttribute('tabIndex');
        expect(node).not.toHaveAttribute('role', 'button');
    });

    test('graph-canvas receives onTransitionClick when consumer supplies it', async () => {
        installMockRecordsFetcher();
        const onTransitionClick = vi.fn();
        const { WorkflowGraph } = await import('../../workflow/workflow-graph.js');
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" onTransitionClick={onTransitionClick} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        expect(screen.getByTestId('transition-click-wired')).toHaveAttribute('data-wired', 'true');
    });

    test('absent callbacks → graph-canvas reports neither wired (proves opt-out works)', async () => {
        installMockRecordsFetcher();
        const { WorkflowGraph } = await import('../../workflow/workflow-graph.js');
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        expect(screen.getByTestId('state-click-wired')).toHaveAttribute('data-wired', 'false');
        expect(screen.getByTestId('transition-click-wired')).toHaveAttribute('data-wired', 'false');
    });

    // The three clauses below test the field name each branch of <EntityRecordWorkflow> hands its
    // callbacks: the named field, the one field the entity has, and each field of a stack. Each is
    // on a catalog where a wrong name taken from the same scope would differ. The named field sorts
    // between two others, so neither `fieldNames[0]` nor the last field passes, and the stack
    // clicks in both of its graphs.
    test('<EntityRecordWorkflow> with `field` → both callbacks receive that field first', async () => {
        installMockRecordsFetcher({ record: { id: 42, payment_status: 'pending' } });
        const onStateClick = vi.fn();
        const onTransitionClick = vi.fn();
        const catalog = buildCatalogWithTransitions([ordersDeliveryStatus, ordersStatus, ordersPaymentStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <EntityRecordWorkflow
                    entity="orders"
                    recordId={42}
                    field="payment_status"
                    onStateClick={onStateClick}
                    onTransitionClick={onTransitionClick}
                />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        const user = userEvent.setup();
        await user.click(screen.getByTestId('node-button-paid'));
        await user.click(screen.getByTestId('edge-button-pending__paid'));
        expect(onStateClick.mock.calls).toEqual([['payment_status', 'paid']]);
        expect(onTransitionClick.mock.calls).toEqual([['payment_status', { from: 'pending', to: 'paid' }]]);
    });

    test('<EntityRecordWorkflow> without `field`, one machine → both callbacks receive that field first', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const onStateClick = vi.fn();
        const onTransitionClick = vi.fn();
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <EntityRecordWorkflow
                    entity="orders"
                    recordId={42}
                    onStateClick={onStateClick}
                    onTransitionClick={onTransitionClick}
                />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        const user = userEvent.setup();
        await user.click(screen.getByTestId('node-button-shipped'));
        await user.click(screen.getByTestId('edge-button-approved__shipped'));
        expect(onStateClick).toHaveBeenCalledTimes(1);
        expect(onStateClick).toHaveBeenCalledWith('status', 'shipped');
        expect(onTransitionClick).toHaveBeenCalledTimes(1);
        expect(onTransitionClick).toHaveBeenCalledWith('status', { from: 'approved', to: 'shipped' });
    });

    test('<EntityRecordWorkflow> without `field`, stacked → each graph\'s callbacks receive ITS field first', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved', payment_status: 'pending' } });
        const onStateClick = vi.fn();
        const onTransitionClick = vi.fn();
        const catalog = buildCatalogWithTransitions([ordersStatus, ordersPaymentStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <EntityRecordWorkflow
                    entity="orders"
                    recordId={42}
                    onStateClick={onStateClick}
                    onTransitionClick={onTransitionClick}
                />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getAllByTestId('graph-canvas-mock')).toHaveLength(2));
        const user = userEvent.setup();
        await user.click(screen.getByTestId('node-button-paid'));
        await user.click(screen.getByTestId('node-button-approved'));
        await user.click(screen.getByTestId('edge-button-pending__refunded'));
        await user.click(screen.getByTestId('edge-button-requested__approved'));
        expect(onStateClick.mock.calls).toEqual([['payment_status', 'paid'], ['status', 'approved']]);
        expect(onTransitionClick.mock.calls).toEqual([
            ['payment_status', { from: 'pending', to: 'refunded' }],
            ['status', { from: 'requested', to: 'approved' }],
        ]);
    });
});
