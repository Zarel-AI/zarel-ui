// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * What a record's reader is offered for a state-machine field, from the engine's own answer.
 *
 * The per-user catalog already says which transitions the reader takes (`actor_transitions`) and which they may only ask for
 * (`actor_requests`); this picks the ones that leave the record's current state and drops the ones that cannot be driven from here.
 * It computes no authority: no role is read, and the floor judges every write again.
 */

import type { ActorTransition, UserVisibleTransitionTool } from '@zarel-ai/sdk';

/** How a transition is gone through: taken by the reader (a write), or asked for (a request an approver decides). */
export type TransitionOffer =
    | { readonly how: 'take'; readonly transition: ActorTransition; readonly action: string | undefined }
    | { readonly how: 'ask'; readonly transition: ActorTransition };

/** Whether the reader owns the record: `unknown` when the record does not say, which is not a refusal. */
export type RecordOwnership = 'mine' | 'theirs' | 'unknown';

/**
 * The offers for `current`, in the contract's order.
 *
 * A transition only the record's owner takes (`when_owner`) is hidden once the record says it is someone else's; when it does not say,
 * it is offered and the floor judges it. A transition that names no action is hidden where the entity's update is only done through a
 * named action (`updateNeedsAction`): the bare record write would be refused `action_required`.
 */
export function transitionOffers(
    tool: UserVisibleTransitionTool,
    current: string,
    ownership: RecordOwnership,
    updateNeedsAction: boolean,
): TransitionOffer[] {
    const offers: TransitionOffer[] = [];
    for (const transition of tool.actor_transitions) {
        if (transition.from !== current || transition.to === current) continue;
        if (transition.when_owner === true && ownership === 'theirs') continue;
        const action = transition.actions?.[0];
        if (action === undefined && updateNeedsAction) continue;
        offers.push({ how: 'take', transition, action });
    }
    for (const transition of tool.actor_requests) {
        if (transition.from !== current || transition.to === current) continue;
        // Asked for by the record's owner alone (`when_owner`): hidden once the record says it is someone else's.
        if (transition.when_owner === true && ownership === 'theirs') continue;
        offers.push({ how: 'ask', transition });
    }
    return offers;
}
