// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `<FieldTransitions>` takes a transition the way the contract says: through the write it names when the reader may take it, as a
// request only when it waits for an approver, and a refusal reads in the reader's language by its code, never by the engine's sentence.
import * as React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ZarelAPIError, type UserToolCatalog } from '@zarel-ai/sdk';
import { EntityProvider } from '../../context/entity-provider.js';
import { FieldTransitions } from '../../transitions/field-transitions.js';
import { setDefaultStateMachineFetcher } from '../../transitions/state-machine-fetcher.js';
import { setDefaultEntityCatalogFetcher } from '../../context/use-entity-catalog.js';
import { setDefaultRecordsFetcher } from '../../records/records-fetcher.js';
import { setDefaultActionsFetcher } from '../../actions/actions-fetcher.js';
import { PrimitivesProvider } from '../../provider/index.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import { formatMessage } from '../../i18n/format-message.js';
import { testPrimitives } from '../test-primitives.js';

const CATALOG = {
    tenant_name: 'demo', user_name: 'u', user_roles: ['courier'],
    entities: [{ entity_name: 'orders', entity_label: 'Pedidos', actions: [], tool_names: [], fields: [
        { name: 'status', type: 'enum', required: true, label: 'Estado', options: ['placed', 'confirmed', 'cancelled'], governed: { initial: 'placed' } },
    ] }],
    transitions: [{
        entity_name: 'orders', field_name: 'status', request_tool_name: 'r', list_pending_tool_name: 'l',
        target_states: ['confirmed', 'cancelled'], inspect: true, transitions: [{ from: 'placed', to: 'confirmed' }, { from: 'placed', to: 'cancelled' }],
        actor_transitions: [{ from: 'placed', to: 'confirmed', actions: ['confirm_order'] }],
        actor_requests: [{ from: 'placed', to: 'cancelled' }],
    }],
    roles: [], flows: [],
} as unknown as UserToolCatalog;

const unused = async (): Promise<never> => { throw new Error('not read here'); };
const dispatch = vi.fn();
const createApprovalRequest = vi.fn();

let queryClient: QueryClient;

function Wrapper({ children }: { children: React.ReactNode }): React.JSX.Element {
    return (
        <QueryClientProvider client={queryClient}>
            <I18nProvider value={{ locale: 'es', t: (k, v) => formatMessage(defaultMessages.es[k] ?? k, v) }}>
                <PrimitivesProvider value={testPrimitives}>{children}</PrimitivesProvider>
            </I18nProvider>
        </QueryClientProvider>
    );
}

describe('FieldTransitions offers what the engine says the reader may do', () => {
    beforeEach(() => {
        queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        dispatch.mockReset();
        createApprovalRequest.mockReset();
        setDefaultEntityCatalogFetcher(async () => CATALOG);
        setDefaultRecordsFetcher({ get: async () => ({ id: 7, status: 'placed' }), create: unused, update: unused, list: unused });
        setDefaultActionsFetcher({ dispatch } as never);
        setDefaultStateMachineFetcher({ createApprovalRequest, listApprovalRequests: unused, getApprovalRequest: unused, resolveApprovalRequest: unused } as never);
    });
    afterEach(() => {
        setDefaultStateMachineFetcher(undefined);
        setDefaultEntityCatalogFetcher(undefined);
        setDefaultRecordsFetcher(undefined);
        setDefaultActionsFetcher(undefined);
    });

    const mount = (): void => {
        render(<Wrapper><EntityProvider entity="orders" catalog={CATALOG}><FieldTransitions entity="orders" recordId={7} field="status" /></EntityProvider></Wrapper>);
    };

    it('takes through the named write and asks only where the engine lists a request', async () => {
        dispatch.mockResolvedValue({ success: true });
        mount();
        expect(await screen.findByTestId('field-transition-confirmed')).toHaveAttribute('data-how', 'take');
        expect(screen.getByTestId('field-transition-cancelled')).toHaveAttribute('data-how', 'ask');

        fireEvent.click(screen.getByTestId('field-transition-confirmed'));
        fireEvent.click(await screen.findByRole('button', { name: defaultMessages.es['transitions.confirm.submit'] as string }));
        await waitFor(() => { expect(dispatch).toHaveBeenCalled(); });
        expect(dispatch.mock.calls[0]?.[0]).toBe('confirm_order');
        expect(dispatch.mock.calls[0]?.[1]).toMatchObject({ record_id: 7, payload: { status: 'confirmed' } });
        expect(createApprovalRequest).not.toHaveBeenCalled();
    });

    it('raises a request for the one that waits for an approver, and says it waits', async () => {
        createApprovalRequest.mockResolvedValue({ id: 'r1' });
        mount();
        fireEvent.click(await screen.findByTestId('field-transition-cancelled'));
        fireEvent.click(await screen.findByRole('button', { name: defaultMessages.es['transitions.confirm.submit'] as string }));
        expect(await screen.findByTestId('field-transition-waiting')).toBeInTheDocument();
        expect(createApprovalRequest.mock.calls[0]?.[0]).toMatchObject({ requested_transition: 'cancelled', record_id: 7 });
        expect(dispatch).not.toHaveBeenCalled();
    });

    it('tells a refusal in the reader\'s language from its code, not the engine\'s sentence', async () => {
        dispatch.mockRejectedValue(new ZarelAPIError(403, 'forbidden', 'action_unauthorized', 'You may not do that'));
        mount();
        fireEvent.click(await screen.findByTestId('field-transition-confirmed'));
        fireEvent.click(await screen.findByRole('button', { name: defaultMessages.es['transitions.confirm.submit'] as string }));
        expect(await screen.findByText(defaultMessages.es['transitions.refusal.notPermitted'] as string)).toBeInTheDocument();
        expect(screen.queryByText('You may not do that')).toBeNull();
    });

    const WAITING = { approval_requests: [
        { kind: 'transition', entity_name: 'orders', record_id: 7, field_name: 'status', status: 'pending' },
        { kind: 'transition', entity_name: 'orders', record_id: 8, field_name: 'status', status: 'pending' },
    ] };

    it('shows a request that waits, from the server, and offers nothing to raise a second until it ends', async () => {
        let list: unknown = WAITING;
        setDefaultStateMachineFetcher({ createApprovalRequest, listApprovalRequests: async () => list, getApprovalRequest: unused, resolveApprovalRequest: unused } as never);
        mount();
        expect(await screen.findByTestId('field-transition-waiting')).toBeInTheDocument();
        expect(screen.getByTestId('field-transition-cancelled')).toBeDisabled();
        expect(screen.getByTestId('field-transition-confirmed')).toBeDisabled();
        // A reload after the request was decided, rejected or expired: the list no longer holds it, and the offers are back.
        cleanup();
        list = { approval_requests: [WAITING.approval_requests[1]] };
        mount();
        await waitFor(() => { expect(screen.getByTestId('field-transition-cancelled')).toBeEnabled(); });
        expect(screen.queryByTestId('field-transition-waiting')).toBeNull();
    });

    it('leaves no notice once the request ends: the list read again is the only answer', async () => {
        let list: unknown = { approval_requests: [] };
        createApprovalRequest.mockImplementation(async () => { list = WAITING; return { id: 'r1' }; });
        setDefaultStateMachineFetcher({ createApprovalRequest, listApprovalRequests: async () => list, getApprovalRequest: unused, resolveApprovalRequest: unused } as never);
        mount();
        fireEvent.click(await screen.findByTestId('field-transition-cancelled'));
        fireEvent.click(await screen.findByRole('button', { name: defaultMessages.es['transitions.confirm.submit'] as string }));
        await waitFor(() => { expect(screen.getByTestId('field-transition-cancelled')).toBeDisabled(); });
        // The approver rejects it: the list no longer holds it, and what the reader was told is gone with it.
        list = { approval_requests: [] };
        await queryClient.invalidateQueries({ queryKey: ['approval_requests'] });
        await waitFor(() => { expect(screen.getByTestId('field-transition-cancelled')).toBeEnabled(); });
        expect(screen.queryByTestId('field-transition-waiting')).toBeNull();
    });

    // A transition a guard holds is a request of kind `write`: it says what it writes in `params` ("the write's fields, as the run will write
    // them"), so the notice follows from a pending write that really changes THIS field of THIS record, and from no other write on the record.
    const heldWrite = (over: Record<string, unknown>): Record<string, unknown> => ({
        kind: 'write', entity_name: 'orders', verb: 'update', record_id: 7, params: { status: 'cancelled' }, status: 'pending', ...over,
    });

    it('shows the notice of a held write that changes this field of this record, and offers nothing until it ends', async () => {
        let list: unknown = { approval_requests: [heldWrite({})] };
        setDefaultStateMachineFetcher({ createApprovalRequest, listApprovalRequests: async () => list, getApprovalRequest: unused, resolveApprovalRequest: unused } as never);
        mount();
        expect(await screen.findByTestId('field-transition-waiting')).toBeInTheDocument();
        expect(screen.getByTestId('field-transition-confirmed')).toBeDisabled();
        cleanup();
        list = { approval_requests: [] };
        mount();
        await waitFor(() => { expect(screen.getByTestId('field-transition-confirmed')).toBeEnabled(); });
        expect(screen.queryByTestId('field-transition-waiting')).toBeNull();
    });

    it.each([
        ['another field of the same record', heldWrite({ params: { note: 'x' } })],
        ['the same field of another record', heldWrite({ record_id: 8 })],
        ['the same field of another entity', heldWrite({ entity_name: 'invoices' })],
        ['a delete of the record', heldWrite({ verb: 'delete', params: {} })],
        ['a create, which has no record yet', heldWrite({ verb: 'create', record_id: undefined })],
    ])('shows no notice for a pending write of %s', async (_what, request) => {
        setDefaultStateMachineFetcher({ createApprovalRequest, listApprovalRequests: async () => ({ approval_requests: [request] }), getApprovalRequest: unused, resolveApprovalRequest: unused } as never);
        mount();
        expect(await screen.findByTestId('field-transition-confirmed')).toBeEnabled();
        await waitFor(() => { expect(screen.queryByTestId('field-transition-waiting')).toBeNull(); });
    });

    it('says in the reader\'s language that it waits for an approver when the engine refuses a second request', async () => {
        createApprovalRequest.mockRejectedValue(new ZarelAPIError(409, 'conflict', 'approval_request_pending', 'already has a pending approval request'));
        mount();
        fireEvent.click(await screen.findByTestId('field-transition-cancelled'));
        fireEvent.click(await screen.findByRole('button', { name: defaultMessages.es['transitions.confirm.submit'] as string }));
        expect(await screen.findByText(defaultMessages.es['transitions.waitingForApprover'] as string)).toBeInTheDocument();
        expect(screen.queryByText(defaultMessages.es['transitions.refusal.conflict'] as string)).toBeNull();
        expect(screen.queryByText('already has a pending approval request')).toBeNull();
    });
});
