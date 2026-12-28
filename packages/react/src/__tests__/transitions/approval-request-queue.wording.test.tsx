// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A decider sees what they decide: the queue names a request's record, transition and roles by the
// catalog's labels, shows the record's values under it, and the time it was raised in their locale.
// It used to show `stop_orders #7`, `status: requested → approved` and an ISO timestamp.
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApprovalRequestItem, UserToolCatalog } from '@zarel-ai/sdk';
import { ApprovalRequestQueue } from '../../transitions/approval-request-queue.js';
import { setDefaultStateMachineFetcher } from '../../transitions/state-machine-fetcher.js';
import { setDefaultEntityCatalogFetcher } from '../../context/use-entity-catalog.js';
import { setDefaultRecordsFetcher } from '../../records/records-fetcher.js';
import { formatDateTime } from '../../lib/format-value.js';

const REQUEST = {
    approval_request_id: 'ar-7', kind: 'transition', entity_name: 'stop_orders', instance_id: 'i-7',
    record_id: 7, field_name: 'status', current_state: 'requested', target_state: 'approved',
    required_roles: ['back_office'], status: 'pending',
    created_at: '2026-11-12T13:43:13.648Z', updated_at: '2026-11-12T13:43:13.648Z',
} as ApprovalRequestItem;

const CATALOG = {
    tenant_name: 'demo-stop-loss', user_name: 'back_office_user', user_roles: ['back_office'],
    entities: [{
        entity_name: 'stop_orders', entity_label: 'Órdenes Stop-Loss',
        fields: [
            { name: 'holding', type: 'reference', required: true, label: 'Posición', references: 'holdings' },
            { name: 'units', type: 'number', required: true, label: 'Unidades' },
            { name: 'status', type: 'enum', required: true, label: 'Estado', options: ['requested', 'approved'], values: { requested: 'Solicitada', approved: 'Aprobada' }, governed: { initial: 'requested' } },
        ],
    }],
    roles: [{ name: 'back_office', label: 'Back Office' }],
    flows: [],
} as unknown as UserToolCatalog;

const unused = async (): Promise<never> => { throw new Error('not read by the queue'); };

describe('ApprovalRequestQueue — what a decider reads', () => {
    beforeEach(() => {
        setDefaultStateMachineFetcher({
            listInstances: unused, listEvents: unused, getApprovalRequest: unused, createApprovalRequest: unused, resolveApprovalRequest: unused,
            listApprovalRequests: async () => ({ count: 1, approval_requests: [REQUEST] }),
        });
        setDefaultEntityCatalogFetcher(async () => CATALOG);
        setDefaultRecordsFetcher({
            get: async () => ({ id: 7, holding: 1, units: 100, status: 'requested', ref_labels: { holding: 'Acme' } }),
            create: unused, update: unused, list: unused,
        });
    });

    afterEach(() => {
        setDefaultStateMachineFetcher(undefined);
        setDefaultEntityCatalogFetcher(undefined);
        setDefaultRecordsFetcher(undefined);
    });

    it('names the record, the transition and the roles by their labels, with the record values and a local time', async () => {
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(<QueryClientProvider client={client}><ApprovalRequestQueue /></QueryClientProvider>);

        const row = await screen.findByTestId('queue-row-ar-7');
        expect(await within(row).findByText('Órdenes Stop-Loss #7')).toBeInTheDocument();
        expect(within(row).getByText('Estado: Solicitada → Aprobada')).toBeInTheDocument();
        expect(within(row).getByText('Back Office')).toBeInTheDocument();
        const values = await within(row).findByTestId('request-values-ar-7');
        expect(values).toHaveTextContent('Posición: Acme');
        expect(values).toHaveTextContent('Unidades: 100');
        expect(within(row).getByText(formatDateTime(REQUEST.created_at, { locale: 'en' }))).toBeInTheDocument();
        expect(within(row).queryByText(REQUEST.created_at)).not.toBeInTheDocument();
    });

    // In a space narrower than six columns (the Desk on a phone) the header row is hidden and each
    // request is a card, so every cell must name its own column, and the decision must be a cell of
    // the row rather than past the border of a scrolled table. jsdom evaluates no container query, so
    // the layout's two halves are held by the classes that switch them.
    it('names every cell by its column, for the card a narrow space lays the row out as', async () => {
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(<QueryClientProvider client={client}><ApprovalRequestQueue /></QueryClientProvider>);

        const row = await screen.findByTestId('queue-row-ar-7');
        const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
        expect(headers).toHaveLength(6);
        const header = screen.getAllByRole('rowgroup')[0]!;
        expect(header.className).toMatch(/(^| )hidden( |$)/);
        expect(header.className).toContain('@3xl:table-header-group');

        const cells = within(row).getAllByRole('cell');
        expect(cells.map((cell) => cell.firstElementChild?.textContent)).toEqual(headers);
        for (const cell of cells) expect(cell.firstElementChild?.className).toContain('@3xl:hidden');
        expect(within(cells[5]!).getByRole('button', { name: /approve/i })).toBeInTheDocument();
    });

    it('shows no values when the decider may not read the record', async () => {
        setDefaultRecordsFetcher({ get: async () => { throw new Error('404'); }, create: unused, update: unused, list: unused });
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(<QueryClientProvider client={client}><ApprovalRequestQueue /></QueryClientProvider>);

        const row = await screen.findByTestId('queue-row-ar-7');
        expect(await within(row).findByText('Órdenes Stop-Loss #7')).toBeInTheDocument();
        expect(within(row).queryByTestId('request-values-ar-7')).not.toBeInTheDocument();
    });
});
