// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A record's transitions speak the contract's words, in the reader's language: the buttons and the
// confirmation name the state and field by their labels, the history shows "Solicitada → Aprobada"
// and the field's own name, and the accessible names come from the catalogue, never fixed English.
import * as React from 'react';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityProvider } from '../../context/entity-provider.js';
import { FieldTransitions } from '../../transitions/field-transitions.js';
import { TransitionTimeline } from '../../transitions/transition-timeline.js';
import { setDefaultStateMachineFetcher } from '../../transitions/state-machine-fetcher.js';
import { setDefaultEntityCatalogFetcher } from '../../context/use-entity-catalog.js';
import { setDefaultRecordsFetcher } from '../../records/records-fetcher.js';
import { PrimitivesProvider } from '../../provider/index.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import { formatMessage } from '../../i18n/format-message.js';
import { testPrimitives } from '../test-primitives.js';

const CATALOG = {
    tenant_name: 'demo', user_name: 'u', user_roles: ['back_office'],
    entities: [{
        entity_name: 'stop_orders', entity_label: 'Órdenes Stop-Loss', actions: [], tool_names: [],
        fields: [
            { name: 'status', type: 'enum', required: true, label: 'Estado', options: ['requested', 'approved', 'rejected'], values: { requested: 'Solicitada', approved: 'Aprobada' }, governed: { initial: 'requested' } },
        ],
    }],
    transitions: [{
        entity_name: 'stop_orders', field_name: 'status', request_tool_name: 'r', list_pending_tool_name: 'l',
        target_states: ['approved', 'rejected'], inspect: true, actor_requests: [],
        actor_transitions: [{ from: 'requested', to: 'approved' }, { from: 'requested', to: 'rejected' }],
        transitions: [{ from: 'requested', to: 'approved' }, { from: 'requested', to: 'rejected' }],
    }],
    roles: [{ name: 'back_office', label: 'Mesa de operaciones' }], flows: [],
} as unknown as UserToolCatalog;

const unused = async (): Promise<never> => { throw new Error('not read here'); };

function spanish(t: (k: string, v?: Record<string, string | number>) => string = (k, v) => formatMessage(defaultMessages.es[k] ?? k, v)): React.FC<{ children: React.ReactNode }> {
    return function Wrapper({ children }) {
        const client = React.useMemo(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }), []);
        return (
            <QueryClientProvider client={client}>
                <I18nProvider value={{ locale: 'es', t }}>
                    <PrimitivesProvider value={testPrimitives}>{children}</PrimitivesProvider>
                </I18nProvider>
            </QueryClientProvider>
        );
    };
}

describe('a record\'s transitions, in the contract\'s words', () => {
    beforeEach(() => {
        setDefaultEntityCatalogFetcher(async () => CATALOG);
        setDefaultRecordsFetcher({ get: async () => ({ id: 7, status: 'requested' }), create: unused, update: unused, list: unused });
        setDefaultStateMachineFetcher({
            listApprovalRequests: unused, getApprovalRequest: unused, createApprovalRequest: unused, resolveApprovalRequest: unused,
            listInstances: async () => ({ instances: [{ id: 'i-1', entity_name: 'stop_orders', record_id: 7, field_name: 'status', current_state: 'approved' }] }),
            listEvents: async () => ({ events: [{ id: 'e-1', instance_id: 'i-1', from_state: 'requested', to_state: 'approved', actor: 'Ana', actor_role: 'back_office', created_at: '2026-11-12T13:43:13.648Z' }] }),
        } as never);
    });
    afterEach(() => {
        setDefaultStateMachineFetcher(undefined);
        setDefaultEntityCatalogFetcher(undefined);
        setDefaultRecordsFetcher(undefined);
    });

    it('FieldTransitions: the buttons, the confirmation and the accessible names name the states and the field by their labels', async () => {
        const Wrapper = spanish();
        render(<Wrapper><EntityProvider entity="stop_orders" catalog={CATALOG}><FieldTransitions entity="stop_orders" recordId={7} field="status" /></EntityProvider></Wrapper>);

        const approve = await screen.findByTestId('field-transition-approved');
        expect(approve).toHaveTextContent('→ Aprobada');
        expect(approve).toHaveAccessibleName('Pasar de Solicitada a Aprobada');
        // A state the catalog does not label reads as its name.
        expect(screen.getByTestId('field-transition-rejected')).toHaveTextContent('→ rejected');
        expect(screen.getByRole('group')).toHaveAccessibleName('Transiciones de Estado');

        fireEvent.click(approve);
        expect(await screen.findByTestId('transition-confirm-preview')).toHaveTextContent('Estado: Solicitada → Aprobada');
    });

    it('TransitionTimeline: each event reads by the states\' labels, and a field heading by the field\'s', async () => {
        const Wrapper = spanish();
        render(<Wrapper><TransitionTimeline entity="stop_orders" recordId={7} /></Wrapper>);

        const event = await screen.findByTestId('timeline-event-e-1');
        expect(within(event).getByText('Solicitada → Aprobada')).toBeInTheDocument();
        // The actor's role reads by the contract's label, never by its internal name.
        expect(event).toHaveTextContent('Ana (Mesa de operaciones)');
        expect(event).not.toHaveTextContent('back_office');
    });
});
