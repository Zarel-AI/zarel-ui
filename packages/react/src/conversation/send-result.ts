// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The ONE mapping from a conversation reply, as the runtime answers `send` and a confirmation
// decision, to the `ConversationSendResult` the component renders. Every host's fetcher answers
// both calls through it, so the pending confirmation reaches the Confirm / Cancel control, and a
// server to connect to reaches the Connect control, the same way whichever host registered the
// fetcher.

import type { ConversationSendResult } from './types.js';

/**
 * A conversation reply as the runtime puts it on the wire — only the members the component reads.
 *
 * Declared here, not imported: the conversation module imports nothing from `@zarel-ai/sdk`
 * (QI-001). The host passes the SDK's `ConversationResponse` straight in, and that call is what
 * proves the two shapes agree.
 */
export interface ConversationReplyWire {
    success: boolean;
    message: string;
    error?: string;
    pending_confirmation?: {
        id: string;
        scope: 'action' | 'flow';
        prompt?: string;
        expires_at?: string;
    };
    connections_required?: Array<{ namespace: string }>;
    conversation_turn_seq?: number;
}

/** Map a runtime conversation reply onto what `<Conversation>` renders. */
export function conversationSendResultOf(reply: ConversationReplyWire): ConversationSendResult {
    const pending = reply.pending_confirmation;
    const connections = reply.connections_required;
    return {
        success: reply.success,
        message: reply.message,
        ...(reply.error !== undefined ? { error: reply.error } : {}),
        ...(reply.conversation_turn_seq !== undefined ? { turnNumber: reply.conversation_turn_seq } : {}),
        ...(pending !== undefined ? {
            pendingConfirmation: {
                id: pending.id,
                scope: pending.scope,
                ...(pending.prompt !== undefined ? { prompt: pending.prompt } : {}),
                ...(pending.expires_at !== undefined ? { expiresAt: pending.expires_at } : {}),
            },
        } : {}),
        ...(connections !== undefined && connections.length > 0
            ? { connectionsRequired: connections.map((c) => ({ namespace: c.namespace })) }
            : {}),
    };
}

/**
 * What `send` and a confirmation decision answer once the turn kept the person's turn (`202`):
 * the turn is worked after the answer, and its reply is the answer kept `pending` under
 * `turn_number`. Declared here for the reason `ConversationReplyWire` is.
 */
export interface ConversationAcceptedWire {
    session_key: string;
    conversation_turn_seq: number;
    turn_number: number;
    state: 'pending';
}

/**
 * What a turn answered `202` settled as: its stored turn — its reply, how it settled, its answer, its
 * controls, and the challenge its session holds while it still holds it.
 */
export interface ConversationSettledWire {
    turn: {
        state: 'pending' | 'answered' | 'failed';
        content: string;
        failure_code?: string;
        /** An answered turn's answer, whole, as it was stored when the turn settled. */
        answer?: { success: boolean; error?: string };
        connections_required?: Array<{ namespace: string }>;
        pending_confirmation?: ConversationReplyWire['pending_confirmation'];
    };
}

function isAccepted(answer: ConversationReplyWire | ConversationAcceptedWire | ConversationReplayWire): answer is ConversationAcceptedWire {
    return 'turn_number' in answer && answer.state === 'pending';
}

/**
 * What a turn sent again under its `Idempotency-Key` answers (`200`): the turn the first attempt kept, as the
 * turns read answers it now, which may have settled since the `202` the client never read. Declared here for the
 * reason `ConversationReplyWire` is.
 */
export interface ConversationReplayWire {
    success: true;
    deduplicated: true;
    data: ConversationSettledWire['turn'] & { session_key: string; turn_number: number };
}

function isReplay(answer: ConversationReplyWire | ConversationAcceptedWire | ConversationReplayWire): answer is ConversationReplayWire {
    return 'deduplicated' in answer && answer.deduplicated === true && 'data' in answer;
}

/** A settled turn as `<Conversation>` renders it: the same things the synchronous reply said. */
function settledResultOf(turn: ConversationSettledWire['turn'], turnSeq: number, answerTurnNumber: number): ConversationSendResult {
    const pending = turn.pending_confirmation;
    const failed = turn.state !== 'answered';
    // A refused turn's error is its refusal's code; an answered one carries the `success` and `error`
    // its stored answer had, as the synchronous reply did.
    const error = failed ? turn.failure_code : turn.answer?.error;
    const result = conversationSendResultOf({
        success: !failed && turn.answer?.success !== false,
        message: turn.content,
        ...(error !== undefined ? { error } : {}),
        conversation_turn_seq: turnSeq,
        ...(pending !== undefined ? { pending_confirmation: pending } : {}),
        ...(turn.connections_required !== undefined ? { connections_required: turn.connections_required } : {}),
    });
    return { ...result, answerTurnNumber };
}

/**
 * Map a turn's answer onto what `<Conversation>` renders, whichever answer it was: a reply, a `202`
 * whose reply the host waits for with `settle` — the SDK's `conversation.settled` — or the replay of
 * a turn already kept, read as the `202` it stands in for when it is still pending and as the settled
 * turn when it is not. A settled turn says the same things the reply did: its stored reply, `failed` with the
 * refusal's code, the servers to connect to, and the challenge the session holds.
 */
export async function conversationSendResultOfAnswer(
    answer: ConversationReplyWire | ConversationAcceptedWire | ConversationReplayWire,
    settle: (accepted: ConversationAcceptedWire) => Promise<ConversationSettledWire>,
): Promise<ConversationSendResult> {
    if (isReplay(answer)) {
        const { data } = answer;
        // The person's turn is the one before its answer: a turn is kept as that pair.
        const turnSeq = data.turn_number - 1;
        if (data.state !== 'pending') return settledResultOf(data, turnSeq, data.turn_number);
        const { turn } = await settle({ session_key: data.session_key, conversation_turn_seq: turnSeq, turn_number: data.turn_number, state: 'pending' });
        return settledResultOf(turn, turnSeq, data.turn_number);
    }
    if (!isAccepted(answer)) return conversationSendResultOf(answer);
    const { turn } = await settle(answer);
    return settledResultOf(turn, answer.conversation_turn_seq, answer.turn_number);
}
