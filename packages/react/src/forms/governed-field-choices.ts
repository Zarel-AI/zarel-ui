// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What a write form offers for a state-machine-governed field — the one derivation every
// form this package renders reads, so the Dashboard's, the website's and an action's form cannot
// come to offer different states.

import type { ActorTransition, FieldToolDefinition, UserVisibleTransitionTool } from '@zarel-ai/sdk';

/** A governed field an update form offers: the record's current value ("no change") and the transitions leaving it. */
export interface GovernedFieldChoices {
    /** The record's current state. Choosing it requests no transition, so the field is not sent. */
    readonly current: string;
    /** The record's current value as stored, in the field's own type: what "no change" puts back. */
    readonly currentValue: unknown;
    /** The transitions the actor may take from `current`, in declaration order; two may share a target. */
    readonly transitions: readonly ActorTransition[];
}

/** A value as a state machine compares it — its string form — or `undefined` for one no state can be. */
export function stateOf(value: unknown): string | undefined {
    return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : undefined;
}

/**
 * What a form offers for `field`: `undefined` when the field is not governed and is the form's like
 * any other, `'absent'` when the form must not offer it, or the choices an update offers.
 *
 * A create never offers it: a record is born at its initial state (`governed.initial`), and the
 * server refuses any other. An update offers it only when a transition leaves the record's current value
 * that the actor may take — read from the catalog's `actor_transitions`, the server's reading of the
 * grants that open each transition, never from the roles themselves — and then offers exactly those transitions'
 * targets beside "no change". A transition the actor takes only as the record's owner (`when_owner`) is
 * offered only when `ownsRecord` says the actor owns it. A form written through a named action
 * (`action`) offers only the transitions that name it, since the server takes a transition through a named action
 * only then, and a form written through none offers every transition. The server judges every
 * request again, its guards included.
 */
export function governedFieldChoices(
    field: FieldToolDefinition,
    mode: 'create' | 'update',
    current: unknown,
    tool: UserVisibleTransitionTool | undefined,
    ownsRecord: boolean,
    action?: string,
): GovernedFieldChoices | 'absent' | undefined {
    if (field.governed === undefined) return undefined;
    if (mode === 'create') return 'absent';
    const from = stateOf(current);
    if (tool === undefined || from === undefined) return 'absent';
    const transitions: ActorTransition[] = [];
    for (const transition of tool.actor_transitions) {
        if (transition.from !== from || transition.to === from) continue;
        if (transition.when_owner === true && !ownsRecord) continue;
        if (action !== undefined && transition.actions?.includes(action) !== true) continue;
        transitions.push(transition);
    }
    return transitions.length === 0 ? 'absent' : { current: from, currentValue: current, transitions };
}

/** Whether the chosen value of a governed field requests a transition that demands a reason — any of them, when two share the target. */
export function chosenTransitionRequiresReason(choices: GovernedFieldChoices, chosen: unknown): boolean {
    const to = stateOf(chosen);
    if (to === undefined || to === choices.current) return false;
    return choices.transitions.some((transition) => transition.to === to && transition.requires_reason === true);
}

/**
 * The field as the form's input renders it: an `enum` over "no change" and the targets, whatever
 * type the field declares, with "no change" labelled as such.
 */
export function governedInputField(
    field: FieldToolDefinition,
    choices: GovernedFieldChoices,
    noChangeLabel: (state: string) => string,
): FieldToolDefinition {
    const labelOf = (state: string): string =>
        (field.values != null && Object.prototype.hasOwnProperty.call(field.values, state) ? field.values[state] : undefined) ?? state;
    const values: Record<string, string> = { [choices.current]: noChangeLabel(labelOf(choices.current)) };
    for (const transition of choices.transitions) values[transition.to] = labelOf(transition.to);
    return {
        ...field,
        type: 'enum',
        options: [...new Set([choices.current, ...choices.transitions.map((transition) => transition.to)])],
        values,
    };
}

/**
 * The value the form holds for a chosen state, in the type the record holds the field in, read off the
 * record's own value rather than a list of field types: the form's resolver compiles the field as
 * declared, so a boolean field is held `true`/`false` and a number one as a number, and "no change"
 * puts back the very value the record holds, so the field is not dirty and is not sent.
 */
export function governedValueOf(choices: GovernedFieldChoices, state: string): unknown {
    if (state === choices.current) return choices.currentValue;
    if (typeof choices.currentValue === 'boolean') return state === 'true';
    if (typeof choices.currentValue === 'number') return Number(state);
    return state;
}
