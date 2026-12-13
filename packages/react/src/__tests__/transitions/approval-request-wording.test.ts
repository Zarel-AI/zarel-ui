// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A request names its entity, field, states and roles by their declared names. The catalog labels
 * each in the reader's language, and a name it does not label reads as the name itself.
 */
import { describe, expect, it } from 'vitest';
import type { ApprovalRequestItem, UserToolCatalog } from '@zarel-ai/sdk';
import { NAMES_ONLY, wordingOf } from '../../transitions/approval-request-wording';
import { approvalRequestChange, approvalRequestRoles, approvalRequestTarget } from '../../transitions/approval-request-subject';

const t = ((key: string): string => key) as Parameters<typeof approvalRequestChange>[0];

const CATALOG = {
    tenant_name: 'demo-stop-loss', user_name: 'back_office_user', user_roles: ['back_office'],
    entities: [{
        entity_name: 'stop_orders', entity_label: 'Órdenes Stop-Loss',
        fields: [
            { name: 'holding', type: 'reference', required: true, label: 'Posición', references: 'holdings' },
            { name: 'units', type: 'number', required: true, label: 'Unidades' },
            { name: 'trigger_price', type: 'currency', required: true, label: 'Precio de disparo' },
            { name: 'status', type: 'enum', required: true, label: 'Estado', options: ['requested', 'approved'], values: { requested: 'Solicitada', approved: 'Aprobada' }, governed: { initial: 'requested' } },
            { name: 'needs_review', type: 'boolean', required: true, compute: { expression: 'x', strategy: 'read' } },
            { name: 'note', type: 'string', required: false, label: 'Nota' },
        ],
    }],
    roles: [{ name: 'back_office', label: 'Back Office' }],
    flows: [],
} as unknown as UserToolCatalog;

const REQUEST = {
    approval_request_id: '00000000-0000-4000-8000-000000000001', kind: 'transition',
    entity_name: 'stop_orders', instance_id: '00000000-0000-4000-8000-000000000002', record_id: 7,
    field_name: 'status', current_state: 'requested', target_state: 'approved',
    required_roles: ['back_office'], status: 'pending',
    created_at: '2026-11-12T13:43:13.648Z', updated_at: '2026-11-12T13:43:13.648Z',
} as ApprovalRequestItem;

describe('what a request reads as', () => {
    it('reads the entity, the transition and the roles by the labels the catalog gives them', () => {
        const wording = wordingOf(CATALOG);
        expect(approvalRequestTarget(t, REQUEST, wording)).toBe('Órdenes Stop-Loss #7');
        expect(approvalRequestChange(t, REQUEST, wording)).toBe('Estado: Solicitada → Aprobada');
        expect(approvalRequestRoles(REQUEST, wording)).toBe('Back Office');
    });

    it('reads a name the catalog does not label, and every name with no catalog, as the name', () => {
        const unlabelled = { ...REQUEST, target_state: 'rejected', required_roles: ['auditor'] } as ApprovalRequestItem;
        expect(approvalRequestChange(t, unlabelled, wordingOf(CATALOG))).toBe('Estado: Solicitada → rejected');
        expect(approvalRequestRoles(unlabelled, wordingOf(CATALOG))).toBe('auditor');
        expect(wordingOf(undefined)).toBe(NAMES_ONLY);
        expect(approvalRequestChange(t, REQUEST)).toBe('status: requested → approved');
    });

    it('summarizes a record by the fields a create must give, never a governed or computed one', () => {
        expect(wordingOf(CATALOG).summaryFields('stop_orders').map((f) => f.name)).toEqual(['holding', 'units', 'trigger_price']);
        expect(wordingOf(CATALOG).summaryFields('unknown')).toEqual([]);
    });
});
