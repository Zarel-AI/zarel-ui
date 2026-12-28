// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T032 — active-state highlight coverage (US2).

import { describe, test, expect, afterEach, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { WorkflowGraph } from '../../workflow/workflow-graph.js';
import {
    RenderEnv,
    buildCatalogWithTransitions,
    installMockRecordsFetcher,
    makeTransitionTool,
    uninstallMockFetchers,
} from './test-helpers.js';

vi.mock('@xyflow/react/dist/style.css', () => ({}));
vi.mock('../../workflow/graph-canvas.js', () => ({
    GraphCanvas: ({ nodes, edges }: {
        nodes: ReadonlyArray<{ id: string; isActive: boolean; emphasis: string }>;
        edges: ReadonlyArray<{ id: string; emphasis: string; from: string }>;
    }): React.JSX.Element => (
        <div data-testid="graph-canvas-mock">
            {nodes.map((n) => (
                <div
                    key={n.id}
                    data-testid={`mock-node-${n.id}`}
                    data-active={n.isActive ? 'true' : undefined}
                    data-emphasis={n.emphasis}
                    aria-current={n.isActive ? 'true' : undefined}
                >{n.id}</div>
            ))}
            {edges.map((e) => (
                <div
                    key={e.id}
                    data-testid={`mock-edge-${e.id}`}
                    data-emphasis={e.emphasis}
                >{e.from}</div>
            ))}
        </div>
    ),
    default: (): React.JSX.Element => <div />,
}));

const ordersStatus = makeTransitionTool({
    entity_name: 'orders',
    field_name: 'status',
    transitions: [
        { from: 'requested', to: 'approved' },
        { from: 'approved', to: 'shipped' },
        { from: 'shipped', to: 'delivered' },
        { from: 'requested', to: 'cancelled' },
        { from: 'approved', to: 'cancelled' },
    ],
});

beforeEach(() => {
    // Suppress dev-warn from data-drift test below
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
    uninstallMockFetchers();
    vi.restoreAllMocks();
});

describe('<WorkflowGraph> active highlight (US2)', () => {
    test('aria-current="true" on the active node when record current state matches a declared state', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        const activeNode = screen.getByTestId('mock-node-approved');
        await waitFor(() => expect(activeNode).toHaveAttribute('aria-current', 'true'));
        // Other nodes do not have aria-current
        expect(screen.getByTestId('mock-node-requested')).not.toHaveAttribute('aria-current');
    });

    test('outgoing transitions from active state get emphasized class; others get de-emphasized', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        await waitFor(() => {
            // approved → shipped is outgoing; should be emphasized
            expect(screen.getByTestId('mock-edge-approved__shipped')).toHaveAttribute('data-emphasis', 'emphasized');
            // approved → cancelled is outgoing; should be emphasized
            expect(screen.getByTestId('mock-edge-approved__cancelled')).toHaveAttribute('data-emphasis', 'emphasized');
            // requested → approved is NOT outgoing from active; should be de-emphasized
            expect(screen.getByTestId('mock-edge-requested__approved')).toHaveAttribute('data-emphasis', 'de-emphasized');
        });
    });

    test('unreachable nodes get de-emphasized but remain in the DOM', async () => {
        installMockRecordsFetcher({ record: { id: 42, status: 'approved' } });
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        // delivered is NOT one-hop reachable from approved (you'd need approved → shipped → delivered)
        await waitFor(() =>
            expect(screen.getByTestId('mock-node-delivered')).toHaveAttribute('data-emphasis', 'de-emphasized'),
        );
        // delivered is still in the DOM
        expect(screen.getByTestId('mock-node-delivered')).toBeInTheDocument();
    });

    test('recordId supplied but record[field] is null → no highlight, no warn', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        installMockRecordsFetcher({ record: { id: 42, status: null } });
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        // No node is active
        for (const id of ['requested', 'approved', 'shipped', 'delivered', 'cancelled']) {
            expect(screen.getByTestId(`mock-node-${id}`)).not.toHaveAttribute('aria-current');
        }
        // No data-drift warn fired
        expect(warnSpy).not.toHaveBeenCalled();
    });

    test('recordId supplied but record[field] doesn\'t match any declared state → no highlight, dev console.warn fires', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        installMockRecordsFetcher({ record: { id: 42, status: 'unknown_state_xyz' } });
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument());
        await waitFor(() => expect(warnSpy).toHaveBeenCalled());
        const message = warnSpy.mock.calls[0]?.[0] as string;
        expect(message).toContain('unknown_state_xyz');
        expect(message).toContain('orders.status');
        // No node is active
        for (const id of ['requested', 'approved', 'shipped', 'delivered', 'cancelled']) {
            expect(screen.getByTestId(`mock-node-${id}`)).not.toHaveAttribute('aria-current');
        }
    });

    test('record fetch fails → static graph still renders + soft inline highlight-error message', async () => {
        const { setDefaultRecordsFetcher } = await import('../../records/records-fetcher.js');
        setDefaultRecordsFetcher({
            get: () => Promise.reject(new Error('Network error')),
            list: () => Promise.reject(new Error('not used')),
            create: () => Promise.reject(new Error('not used')),
            update: () => Promise.reject(new Error('not used')),
            delete: () => Promise.reject(new Error('not used')),
            bulk: () => Promise.reject(new Error('not used')),
        } as never);
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('workflow-graph-record-error')).toBeInTheDocument());
        // Static graph still renders
        expect(screen.getByTestId('graph-canvas-mock')).toBeInTheDocument();
        // Soft message contains the highlight-error prefix + Network error
        expect(screen.getByTestId('workflow-graph-record-error').textContent).toContain('Network error');
    });
});
