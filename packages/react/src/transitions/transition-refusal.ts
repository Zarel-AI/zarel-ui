// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * What a refusal of a transition is told as, in the reader's language.
 *
 * The engine answers a refused write or request with a status and a code, and its sentence is in the caller's locale only where the
 * contract declared one. A component that showed `error.message` showed the engine's English for every refusal it had no words
 * for. This names the refusals a transition can meet by their CODE, and each is a catalogue message, so the reader reads it in
 * their own language; only a refusal by a rule of the contract (`validation_violation`) carries the contract author's own words,
 * which the engine says in the caller's locale and the component shows as they are.
 */

import type { ZarelAPIError } from '@zarel-ai/sdk';

/** The refusals a transition can meet, by what the reader can do about each. */
export type TransitionRefusalKind =
    | 'reason_required'
    | 'not_permitted'
    | 'conflict'
    | 'waiting'
    | 'precondition'
    | 'not_found'
    | 'rule'
    | 'generic';

/** What the reader is shown: the contract's own words for a rule that refused it, else the catalogue message for the kind. */
export interface TransitionRefusal {
    readonly kind: TransitionRefusalKind;
    /** The rule's own words, only for `rule`. */
    readonly words?: string;
    /** The field the refusal is about, so the dialog can say it beside it. */
    readonly field?: string;
}

function isApiError(error: unknown): error is ZarelAPIError {
    return error instanceof Error && error.name === 'ZarelAPIError';
}

/** The kind of a refusal, read off its code (and, for a conflict, its status): never off its sentence. */
export function transitionRefusalOf(error: unknown): TransitionRefusal {
    if (!isApiError(error)) return { kind: 'generic' };
    switch (error.code.toLowerCase()) {
    case 'reason_required': return { kind: 'reason_required', field: 'reason' };
    case 'action_unauthorized':
    case 'approval_request_not_permitted':
    case 'permission_denied':
    case 'insufficient_permissions':
    case 'forbidden': return { kind: 'not_permitted' };
    case 'precondition_failed': return { kind: 'precondition' };
    // An approval request already waits on the field: nothing the reader sends can move it until an approver decides.
    case 'approval_request_pending': return { kind: 'waiting' };
    case 'conflict': return { kind: 'conflict' };
    case 'unknown_action':
    case 'not_found': return { kind: 'not_found' };
    case 'validation_violation':
        return error.violation === undefined ? { kind: 'precondition' } : { kind: 'rule', words: error.violation.description };
    default:
        if (error.status === 403) return { kind: 'not_permitted' };
        if (error.status === 404) return { kind: 'not_found' };
        // A 409 that is not a request for consent or a wait for a person: the record moved, or a request already holds it.
        if (error.status === 409) return { kind: 'conflict' };
        return { kind: 'generic' };
    }
}
