// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The one mapping from a runtime conversation reply to what `<Conversation>` renders. Every host's
// fetcher answers `sendTurn` and `decideConfirmation` through it.

import { describe, test, expect } from 'vitest';
import { conversationSendResultOf, conversationSendResultOfAnswer, type ConversationAcceptedWire } from '../../conversation/send-result.js';

describe('conversationSendResultOf', () => {
    test('a reply with nothing pending carries success and message, and no pending confirmation', () => {
        expect(conversationSendResultOf({ success: true, message: 'Done.' })).toEqual({ success: true, message: 'Done.' });
    });

    test('the number the server kept the person\'s turn as becomes the view\'s', () => {
        expect(conversationSendResultOf({ success: true, message: 'Done.', conversation_turn_seq: 7 }))
            .toEqual({ success: true, message: 'Done.', turnNumber: 7 });
    });

    test('a refused turn keeps its error', () => {
        expect(conversationSendResultOf({ success: false, message: '', error: 'refused' }))
            .toEqual({ success: false, message: '', error: 'refused' });
    });

    test('the pending confirmation is renamed to the view, expires_at becoming expiresAt', () => {
        const out = conversationSendResultOf({
            success: true,
            message: 'This needs your confirmation.',
            pending_confirmation: { id: 'c-1', scope: 'flow', prompt: 'Approve limit 12?', expires_at: '2026-09-28T12:05:00.000Z' },
        });
        expect(out).toEqual({
            success: true,
            message: 'This needs your confirmation.',
            pendingConfirmation: { id: 'c-1', scope: 'flow', prompt: 'Approve limit 12?', expiresAt: '2026-09-28T12:05:00.000Z' },
        });
    });

    test('an absent prompt or expiry stays absent, not undefined', () => {
        const out = conversationSendResultOf({ success: true, message: 'm', pending_confirmation: { id: 'c-2', scope: 'action' } });
        expect(out.pendingConfirmation).toStrictEqual({ id: 'c-2', scope: 'action' });
        expect(Object.keys(out)).toEqual(['success', 'message', 'pendingConfirmation']);
    });

    test('ADR-0152 D4: the servers to connect to become the view\'s, and an empty list is none', () => {
        const out = conversationSendResultOf({ success: false, message: 'm', connections_required: [{ namespace: 'crm' }] });
        expect(out.connectionsRequired).toStrictEqual([{ namespace: 'crm' }]);
        expect(Object.keys(conversationSendResultOf({ success: true, message: 'm', connections_required: [] })))
            .toEqual(['success', 'message']);
    });

    test('nothing the wire carries beyond what the view names reaches the component', () => {
        // A text channel's reply code and the turn's trace id are the host's business, not the view's.
        const wire = {
            success: true,
            message: 'm',
            trace_id: 't-1',
            pending_confirmation: { id: 'c-3', scope: 'action' as const, code: '4821' },
        };
        expect(conversationSendResultOf(wire)).toStrictEqual({
            success: true,
            message: 'm',
            pendingConfirmation: { id: 'c-3', scope: 'action' },
        });
    });
});

describe('conversationSendResultOfAnswer', () => {
    const accepted: ConversationAcceptedWire = { session_key: 'sk', conversation_turn_seq: 3, turn_number: 4, state: 'pending' };

    test('a reply is mapped as it is, and nothing is waited for', async () => {
        let waited = false;
        const out = await conversationSendResultOfAnswer({ success: true, message: 'Done.' }, async () => {
            waited = true;
            throw new Error('not waited for');
        });
        expect(out).toEqual({ success: true, message: 'Done.' });
        expect(waited).toBe(false);
    });

    test('a 202 is waited for, and its settled answer says what the reply did: the person\'s turn, the controls', async () => {
        const out = await conversationSendResultOfAnswer(accepted, async (a) => {
            expect(a).toBe(accepted);
            return {
                turn: {
                    state: 'answered', content: 'Done.', connections_required: [{ namespace: 'gh' }],
                    pending_confirmation: { id: 'c-1', scope: 'action', prompt: 'Sure?' },
                },
            };
        });
        expect(out).toEqual({
            success: true,
            message: 'Done.',
            turnNumber: 3,
            answerTurnNumber: 4,
            pendingConfirmation: { id: 'c-1', scope: 'action', prompt: 'Sure?' },
            connectionsRequired: [{ namespace: 'gh' }],
        });
    });

    test('a 202 whose turn failed is a refused turn: its stored words, and the refusal\'s code as its error', async () => {
        const out = await conversationSendResultOfAnswer(accepted, async () => ({
            turn: { state: 'failed', content: 'No service could answer.', failure_code: 'NO_LLM_SERVICE_ANSWERED' },
        }));
        expect(out).toEqual({ success: false, message: 'No service could answer.', error: 'NO_LLM_SERVICE_ANSWERED', turnNumber: 3, answerTurnNumber: 4 });
    });

    test('a 202 whose turn was answered with success false is not a success: its words, and its answer\'s error', async () => {
        const out = await conversationSendResultOfAnswer(accepted, async () => ({
            turn: { state: 'answered', content: 'That is not something I can do here.', answer: { success: false, error: 'INTENT_OUT_OF_SCOPE: not available' } },
        }));
        expect(out).toEqual({
            success: false, message: 'That is not something I can do here.', error: 'INTENT_OUT_OF_SCOPE: not available', turnNumber: 3, answerTurnNumber: 4,
        });
    });

    test('an answered turn with success false and no error is still not a success', async () => {
        const out = await conversationSendResultOfAnswer(accepted, async () => ({ turn: { state: 'answered', content: 'Blocked.', answer: { success: false } } }));
        expect(out).toEqual({ success: false, message: 'Blocked.', turnNumber: 3, answerTurnNumber: 4 });
    });

    test('a replay of a turn already settled is its settled turn, read as the 202 it stands in for would have been', async () => {
        const out = await conversationSendResultOfAnswer(
            { success: true, deduplicated: true, data: { session_key: 's', turn_number: 4, state: 'answered', content: 'Done.' } },
            async () => { throw new Error('a settled turn is not waited for'); },
        );
        expect(out).toEqual({ success: true, message: 'Done.', turnNumber: 3, answerTurnNumber: 4 });
    });

    test('a replay of a turn still pending is waited for as an accepted one is', async () => {
        const settleCalls: unknown[] = [];
        const out = await conversationSendResultOfAnswer(
            { success: true, deduplicated: true, data: { session_key: 's', turn_number: 4, state: 'pending', content: '' } },
            async (a) => { settleCalls.push(a); return { turn: { state: 'answered', content: 'Later.' } }; },
        );
        expect(settleCalls).toEqual([{ session_key: 's', conversation_turn_seq: 3, turn_number: 4, state: 'pending' }]);
        expect(out).toEqual({ success: true, message: 'Later.', turnNumber: 3, answerTurnNumber: 4 });
    });
});
