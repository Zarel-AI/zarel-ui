// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A transition request's `current_state` is told only to a caller who may read its record,
 * so the transition a decider who may not is shown names the target alone. It rendered `undefined` as the
 * origin: the template interpolated an optional member, which no lint rule here refuses.
 */
import { describe, expect, it } from 'vitest';
import type { ApprovalRequestItem } from '@zarel-ai/sdk';
import { approvalRequestChange } from '../../transitions/approval-request-subject.js';

const t = ((key: string): string => key) as Parameters<typeof approvalRequestChange>[0];

const transition = (currentState?: string): ApprovalRequestItem => ({
    approval_request_id: '00000000-0000-4000-8000-000000000001',
    kind: 'transition',
    entity_name: 'tickets',
    instance_id: '00000000-0000-4000-8000-000000000002',
    record_id: 2,
    field_name: 'status',
    ...(currentState !== undefined ? { current_state: currentState } : {}),
    target_state: 'approved',
    required_roles: ['risk_officer'],
    quorum: 1,
    approvals_given: 0,
    status: 'pending',
    created_at: '2026-10-13T00:00:00.000Z',
    updated_at: '2026-10-13T00:00:00.000Z',
});

describe('the transition a transition request asks for', () => {
    it('names the state it leaves when the caller is told it', () => {
        expect(approvalRequestChange(t, transition('hitl_required'))).toBe('status: hitl_required → approved');
    });

    it('names the target alone when the caller may not read the record', () => {
        expect(approvalRequestChange(t, transition())).toBe('status: → approved');
    });
});

const heldWrite = (guards: ReadonlyArray<{ name: string; prompt?: string }>): ApprovalRequestItem => ({
    approval_request_id: '00000000-0000-4000-8000-000000000003',
    kind: 'write',
    entity_name: 'claims',
    verb: 'update',
    record_id: 3,
    params: { approved_amount: 900 },
    guards: guards.map((g) => ({ ...g, deciders: ['supervisor'], quorum: 1 })),
    required_roles: ['supervisor'],
    quorum: 1,
    approvals_given: 0,
    status: 'pending',
    created_at: '2026-11-12T00:00:00.000Z',
    updated_at: '2026-11-12T00:00:00.000Z',
});

describe('the write a held-write request asks for', () => {
    it('reads each guard by the prompt its contract declares, never by its declared name', () => {
        expect(approvalRequestChange(t, heldWrite([
            { name: 'confirm_full_approval', prompt: '¿Pagar el reclamo completo?' },
            { name: 'status__open__paid', prompt: '¿Marcarlo como pagado?' },
        ]))).toBe('transitions.write.verb.update — ¿Pagar el reclamo completo? · ¿Marcarlo como pagado?');
    });

    it('reads a guard by its name only when its contract declares no prompt', () => {
        expect(approvalRequestChange(t, heldWrite([{ name: 'confirm_full_approval' }])))
            .toBe('transitions.write.verb.update — confirm_full_approval');
    });
});
