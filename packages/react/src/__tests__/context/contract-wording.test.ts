// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A request names its entity, field, states and roles by their declared names. The catalog labels
 * each in the reader's language, and a name it does not label reads as the name itself.
 */
import { describe, expect, it } from 'vitest';
import type { ApprovalRequestItem, AuthorizationStatement, UserToolCatalog } from '@zarel-ai/sdk';
import { NAMES_ONLY, wordingOf, transitionLine, actionLabel, grantTargetLabel } from '../../context/contract-wording.js';
import { approvalRequestChange, approvalRequestRoles, approvalRequestTarget } from '../../transitions/approval-request-subject.js';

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

describe('the one line a transition reads as, and the words of a grant', () => {
    const words = (key: string, vars?: Record<string, string | number>): string =>
        vars === undefined ? key : `${key}(${Object.entries(vars).map(([k, v]) => `${k}=${v}`).join(',')})`;

    it('says field, origin and target by their labels, and the target alone when the origin is not told', () => {
        const wording = wordingOf(CATALOG);
        expect(transitionLine(wording, 'stop_orders', 'status', 'requested', 'approved')).toBe('Estado: Solicitada → Aprobada');
        expect(transitionLine(wording, 'stop_orders', 'status', undefined, 'approved')).toBe('Estado: → Aprobada');
        expect(transitionLine(NAMES_ONLY, 'stop_orders', 'status', 'requested', 'approved')).toBe('status: requested → approved');
    });

    it('words an action from the closed vocabularies, and a name it has no words for as the name', () => {
        expect(actionLabel(words, 'read')).toBe('roles.action.read');
        expect(actionLabel(words, 'retry')).toBe('roles.action.retry');
        expect(actionLabel(words, 'something_new')).toBe('something new');
    });

    it('has words for every action the contract language names, so none reads as its bare name', () => {
        // Total by type: an action the published grammar gains does not compile until it is listed here.
        type ActionOf<S> = S extends unknown ? keyof S : never;
        const actions: Record<ActionOf<AuthorizationStatement>, true> = {
            create: true, read: true, update: true, delete: true, list: true, assign_owner: true, sync: true, approve: true, availability: true, erase: true,
            trigger: true, resume: true, inspect: true, answer: true, use: true, execute: true,
            retry: true, verify: true, import_tenant_data: true, promote_contract: true,
        };
        expect(Object.keys(actions).filter((action) => !actionLabel(words, action).startsWith('roles.action.'))).toEqual([]);
    });

    it('words what a grant is on: an entity by its label, the other roots by their kind, an unknown path as itself', () => {
        const wording = wordingOf(CATALOG);
        expect(grantTargetLabel(words, wording, 'records/stop_orders')).toBe('Órdenes Stop-Loss');
        expect(grantTargetLabel(words, wording, 'records/unlabelled')).toBe('unlabelled');
        expect(grantTargetLabel(words, wording, 'channels/keys')).toBe('roles.on.section.channelsKeys');
        expect(grantTargetLabel(words, wording, 'identity/keys')).toBe('roles.on.section.identityKeys');
        expect(grantTargetLabel(words, wording, 'api_keys')).toBe('api_keys');
        expect(grantTargetLabel(words, wording, 'channels/desk')).toBe('roles.on.channel(name=desk)');
        expect(grantTargetLabel(words, wording, 'mcp/crm/lookup')).toBe('roles.on.mcpTool(name=crm/lookup)');
        expect(grantTargetLabel(words, wording, 'nowhere/at/all')).toBe('nowhere/at/all');
    });

    it('words a runtime resource by its path before any prefix, and one flow\'s runs as the flow', () => {
        const wording = wordingOf(CATALOG);
        expect(grantTargetLabel(words, wording, 'audit/traces')).toBe('roles.on.resource.auditTraces');
        expect(grantTargetLabel(words, wording, 'credentials/llm_service')).toBe('roles.on.resource.credentialsLlmService');
        // The outbox and the verified bindings are resources, never channels named `directives` and `bindings`.
        expect(grantTargetLabel(words, wording, 'channels/directives')).toBe('roles.on.resource.channelDirectives');
        expect(grantTargetLabel(words, wording, 'channels/bindings')).toBe('roles.on.resource.channelBindings');
        expect(grantTargetLabel(words, wording, 'flows/instances')).toBe('roles.on.resource.flowRuns');
        expect(grantTargetLabel(words, wording, 'flows/instances/refund_flow')).toBe('roles.on.flow(name=refund_flow)');
        // Every entity's records is a resource; one entity's is the entity.
        expect(grantTargetLabel(words, wording, 'records')).toBe('roles.on.resource.records');
        expect(grantTargetLabel(words, wording, 'system')).toBe('roles.on.system');
    });
});
