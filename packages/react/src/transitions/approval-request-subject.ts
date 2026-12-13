// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { ApprovalRequestItem } from '@zarel-ai/sdk';
import type { LibraryI18n } from '../i18n/use-i18n';
import { NAMES_ONLY, type RequestWording } from './approval-request-wording';

/**
 * WHAT A REQUEST IS ABOUT, as the queue, the detail page and the decision dialog show it.
 * An approval request holds a transition on a state field, a write a headless run held for a human, or
 * a grant of a role that would make its holder an approver of the contract; every surface names
 * each the same way, from here, in the labels `wording` gives each name (`useRequestWording`).
 */

/** The entity a request is about; a role assignment and a tool request are about none. */
export function approvalRequestEntity(request: ApprovalRequestItem): string | undefined {
    return request.kind === 'transition' || request.kind === 'write' ? request.entity_name : undefined;
}

/**
 * What it is about: the record (`entity #id`, or the entity alone for a held create, which has no
 * record yet), or the person a role would be granted to.
 */
export function approvalRequestTarget(
    t: LibraryI18n['t'],
    request: ApprovalRequestItem,
    wording: RequestWording = NAMES_ONLY,
): string {
    switch (request.kind) {
    case 'role_assignment':
        return request.assignee_name;
    case 'tool_outcome':
    case 'tool_call':
        return t('transitions.tool.target', { directive: request.tool_directive_id.slice(0, 8) });
    case 'write':
        if (request.record_id === undefined) return `${wording.entityLabel(request.entity_name)} (${t('transitions.write.newRecord')})`;
        return `${wording.entityLabel(request.entity_name)} #${request.record_id}`;
    case 'transition':
        return `${wording.entityLabel(request.entity_name)} #${request.record_id}`;
    }
}

/** Who decides it: the roles it requires, each by its label. */
export function approvalRequestRoles(request: ApprovalRequestItem, wording: RequestWording = NAMES_ONLY): string {
    return request.required_roles.map((role) => wording.roleLabel(role)).join(', ');
}

/**
 * Each verb's label by a LITERAL `t` call, not a key table: the package's key census reads `t('…')`
 * and would call a tabled key dead. Exhaustive over the verb, so a new verb fails to compile here.
 */
function verbLabel(t: LibraryI18n['t'], verb: 'create' | 'update' | 'delete'): string {
    switch (verb) {
    case 'create': return t('transitions.write.verb.create');
    case 'update': return t('transitions.write.verb.update');
    case 'delete': return t('transitions.write.verb.delete');
    }
}

/**
 * The change it asks for: the transition, the held write's verb and what the guards that asked for a human
 * ask — their declared prompts — or the role to grant and the sections of the contract it would
 * approve.
 */
export function approvalRequestChange(
    t: LibraryI18n['t'],
    request: ApprovalRequestItem,
    wording: RequestWording = NAMES_ONLY,
): string {
    switch (request.kind) {
    case 'write':
        // Each guard by what its contract declares it asks, in the reader's language; by its name
        // only when the contract declares no words for it.
        return `${verbLabel(t, request.verb)} — ${request.guards.map((g) => g.prompt ?? g.name).join(' · ')}`;
    case 'role_assignment':
        return `${t('transitions.roleAssignment.grant', { role: wording.roleLabel(request.role_name) })} — ${request.sections.map((s) => s.name).join(', ')}`;
    case 'tool_outcome':
        return `${t('transitions.tool.outcome')} — ${request.guards.map((g) => g.name).join(', ')}`;
    case 'tool_call':
        return `${t('transitions.tool.call')} — ${request.guards.map((g) => g.name).join(', ')}`;
    case 'transition': {
        const field = wording.fieldLabel(request.entity_name, request.field_name);
        const target = wording.stateLabel(request.entity_name, request.field_name, request.target_state);
        // `current_state` is told only to a caller who may read the record: a decider who
        // may not is shown the transition's target alone, never an `undefined` origin.
        return request.current_state === undefined
            ? `${field}: → ${target}`
            : `${field}: ${wording.stateLabel(request.entity_name, request.field_name, request.current_state)} → ${target}`;
    }
    }
}
