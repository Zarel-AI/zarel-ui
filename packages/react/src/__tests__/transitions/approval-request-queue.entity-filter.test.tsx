// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `entityFilter` narrows the queue on the client, by `entity_name`. No test covered that until the
// filter's closure stopped asserting the prop. A non-empty list narrows, and no prop shows
// every row. An EMPTY list is a filter to no entities: it keeps no row, and with show-all
// ticked the empty state still says the filters matched nothing, never that nothing is pending.
// Before a fix `isFiltered` read `[]` as no filter, so the row list and the message disagreed.
// The role half had the opposite disagreement: with no roles in context no role filter is sent,
// yet the message said one was active. The empty state now names exactly the filters applied.
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApprovalRequestItem } from '@zarel-ai/sdk';
import { ApprovalRequestQueue } from '../../transitions/approval-request-queue.js';
import { EntityContext } from '../../context/entity-context.js';
import en from '../../i18n/messages.en.json';
import { setDefaultStateMachineFetcher, type StateMachineFetcher } from '../../transitions/state-machine-fetcher.js';

function request(id: string, entityName: string): ApprovalRequestItem {
    return {
        approval_request_id: id,
        kind: 'transition',
        instance_id: `i-${id}`,
        entity_name: entityName,
        record_id: 7,
        current_state: 'submitted',
        target_state: 'approved',
        field_name: 'status',
        required_roles: ['reviewer'],
        quorum: 1,
        approvals_given: 0,
        status: 'pending',
        created_at: '2026-08-23T00:00:00.000Z',
        updated_at: '2026-08-23T00:00:00.000Z',
    };
}

const CLAIM = request('tr-claim', 'claims');
const ORDER = request('tr-order', 'orders');

const EMPTY = en['transitions.queue.empty'];
const EMPTY_FILTERED = en['transitions.queue.emptyFiltered'];

describe('ApprovalRequestQueue — entityFilter', () => {
    let client: QueryClient;
    let pending: ApprovalRequestItem[];

    beforeEach(() => {
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        pending = [CLAIM, ORDER];
        const fetcher: StateMachineFetcher = {
            listInstances: async () => ({ count: 0, instances: [] }),
            listEvents: async () => ({ count: 0, events: [] }),
            listApprovalRequests: async () => ({ count: pending.length, approval_requests: pending }),
            getApprovalRequest: async () => { throw new Error('the queue reads no single request'); },
            createApprovalRequest: async () => CLAIM,
            resolveApprovalRequest: async () => CLAIM,
        };
        setDefaultStateMachineFetcher(fetcher);
    });

    // The registry is a module-level singleton; see the resolve-body suite.
    afterEach(() => setDefaultStateMachineFetcher(undefined));

    it('shows only the rows whose entity_name the filter lists', async () => {
        render(
            <QueryClientProvider client={client}>
                <ApprovalRequestQueue entityFilter={['orders']} />
            </QueryClientProvider>,
        );
        expect(await screen.findByTestId('queue-row-tr-order')).toBeInTheDocument();
        expect(screen.queryByTestId('queue-row-tr-claim')).not.toBeInTheDocument();
    });

    it('shows every row when no filter is given', async () => {
        render(
            <QueryClientProvider client={client}>
                <ApprovalRequestQueue />
            </QueryClientProvider>,
        );
        expect(await screen.findByTestId('queue-row-tr-order')).toBeInTheDocument();
        expect(screen.getByTestId('queue-row-tr-claim')).toBeInTheDocument();
    });

    it('an empty list keeps no row, and the empty state says the filters matched nothing', async () => {
        render(
            <QueryClientProvider client={client}>
                <ApprovalRequestQueue showAll entityFilter={[]} />
            </QueryClientProvider>,
        );
        expect(await screen.findByText(EMPTY_FILTERED)).toBeInTheDocument();
        expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
        expect(screen.queryByTestId('queue-row-tr-order')).not.toBeInTheDocument();
        expect(screen.queryByTestId('queue-row-tr-claim')).not.toBeInTheDocument();
    });

    it('with show-all and no filter, an empty queue says nothing is pending', async () => {
        pending = [];
        render(
            <QueryClientProvider client={client}>
                <ApprovalRequestQueue showAll />
            </QueryClientProvider>,
        );
        expect(await screen.findByText(EMPTY)).toBeInTheDocument();
        expect(screen.queryByText(EMPTY_FILTERED)).not.toBeInTheDocument();
    });

    it('with no roles in context, the default view sends no role filter and says nothing is pending', async () => {
        pending = [];
        render(
            <QueryClientProvider client={client}>
                <ApprovalRequestQueue />
            </QueryClientProvider>,
        );
        expect(await screen.findByText(EMPTY)).toBeInTheDocument();
        expect(screen.queryByText(EMPTY_FILTERED)).not.toBeInTheDocument();
    });

    it('with roles in context, the default view is filtered by them and says so', async () => {
        pending = [];
        render(
            <QueryClientProvider client={client}>
                <EntityContext.Provider value={{ userRoles: ['reviewer'] } as never}>
                    <ApprovalRequestQueue />
                </EntityContext.Provider>
            </QueryClientProvider>,
        );
        expect(await screen.findByText(EMPTY_FILTERED)).toBeInTheDocument();
        expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    });
});
