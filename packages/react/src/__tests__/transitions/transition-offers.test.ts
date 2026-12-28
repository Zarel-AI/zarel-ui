// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What a reader is offered for a state-machine field comes from the engine's per-user answer alone: what they take, what they may only ask for, and nothing else.
import { describe, expect, it } from 'vitest';
import type { UserVisibleTransitionTool } from '@zarel-ai/sdk';
import { transitionOffers } from '../../transitions/transition-offers.js';

const tool = (over: Partial<UserVisibleTransitionTool>): UserVisibleTransitionTool => ({
    entity_name: 'orders', field_name: 'status', request_tool_name: 'r', list_pending_tool_name: 'l',
    target_states: [], inspect: true, transitions: [], actor_transitions: [], actor_requests: [], ...over,
}) as unknown as UserVisibleTransitionTool;

describe('transitionOffers', () => {
    it('takes a transition through the write it names, and asks only for what the engine lists as a request', () => {
        const offers = transitionOffers(tool({
            actor_transitions: [{ from: 'placed', to: 'confirmed', actions: ['confirm_order'] }],
            actor_requests: [{ from: 'placed', to: 'cancelled' }],
        } as never), 'placed', 'unknown', false);
        expect(offers.map((o) => [o.how, o.transition.to])).toEqual([['take', 'confirmed'], ['ask', 'cancelled']]);
        expect(offers[0]).toMatchObject({ how: 'take', action: 'confirm_order' });
    });

    it('offers nothing that leaves another state, and nothing the engine did not list', () => {
        const t = tool({ actor_transitions: [{ from: 'confirmed', to: 'preparing' }] } as never);
        expect(transitionOffers(t, 'placed', 'unknown', false)).toEqual([]);
    });

    it('hides an owner-only transition once the record is someone else\'s, and offers it when the record does not say', () => {
        const t = tool({ actor_transitions: [{ from: 'placed', to: 'cancelled', when_owner: true, actions: ['cancel'] }] } as never);
        expect(transitionOffers(t, 'placed', 'theirs', false)).toEqual([]);
        expect(transitionOffers(t, 'placed', 'mine', false)).toHaveLength(1);
        expect(transitionOffers(t, 'placed', 'unknown', false)).toHaveLength(1);
    });

    it('asks for an owner-only request on the reader\'s own records alone, as it takes one', () => {
        const t = tool({ actor_requests: [{ from: 'placed', to: 'cancelled', when_owner: true }] } as never);
        expect(transitionOffers(t, 'placed', 'theirs', false)).toEqual([]);
        expect(transitionOffers(t, 'placed', 'mine', false)).toHaveLength(1);
        expect(transitionOffers(t, 'placed', 'unknown', false)).toHaveLength(1);
    });

    it('hides a bare transition where the entity\'s update is done only by a named action', () => {
        const t = tool({ actor_transitions: [{ from: 'placed', to: 'confirmed' }] } as never);
        expect(transitionOffers(t, 'placed', 'unknown', true)).toEqual([]);
        expect(transitionOffers(t, 'placed', 'unknown', false)).toHaveLength(1);
    });
});
