// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { ConversationTurnView } from './types.js';

/**
 * Fold the server's authoritative turn list into what the client is currently showing, when a
 * turn-created event says the session has changed.
 *
 * The server owns the transcript, but the client can be holding turns the server does not have:
 * an error surfaced in-thread when a send was refused before anything was written, the question
 * that drew it, and any message the UI appended itself. Replacing the list outright deletes those;
 * keeping every local turn renders each successful exchange twice, once optimistically and once as
 * the server's own row.
 *
 * So a local turn survives exactly when no unclaimed server turn says the same thing in the same
 * role. That is decided against the list in hand rather than against a flag set when the turn was
 * created, because the client cannot know which of its optimistic turns the server kept — a failed
 * send may still have been recorded, and a refusal may not have been.
 *
 * Matching is a multiset: a reader who asks the same question twice has two server rows, and two
 * local copies claim one each. Role counts as part of the match, so a one-word answer equal to the
 * question is two turns and not one.
 *
 * Order is the position a turn held, not the end of the list. Each surviving local turn is emitted
 * after exactly the server rows accounted for before it, so a message that followed an exchange
 * stays under it.
 */
export function reconcileTurns(
    prev: readonly ConversationTurnView[],
    serverTurns: readonly ConversationTurnView[],
): ConversationTurnView[] {
    /** Role and text together: the same words from the other side are a different turn. */
    const say = (turn: ConversationTurnView): string => `${turn.role}\u0000${turn.content}`;

    // A MULTISET, not a set: a reader who asks the same thing twice has two server rows, and two
    // local copies must claim one each rather than both matching the first.
    const unclaimed = new Map<string, number>();
    for (const turn of serverTurns) unclaimed.set(say(turn), (unclaimed.get(say(turn)) ?? 0) + 1);

    const out: ConversationTurnView[] = [];
    let emitted = 0;
    const emitServerThrough = (upTo: number): void => {
        while (emitted < upTo) {
            const turn = serverTurns[emitted];
            if (turn !== undefined) out.push(turn);
            emitted += 1;
        }
    };

    /** How many server rows are accounted for by what has been walked so far. */
    let accountedFor = 0;
    const claim = (turn: ConversationTurnView): boolean => {
        const left = unclaimed.get(say(turn)) ?? 0;
        if (left === 0) return false;
        unclaimed.set(say(turn), left - 1);
        return true;
    };

    for (const turn of prev) {
        // A row this client already read from the server. Its fresh copy is authoritative, so it
        // is not emitted from here — but it still accounts for one of the server's rows.
        if (turn.turnNumber >= 0) { claim(turn); accountedFor += 1; continue; }
        // An optimistic turn the server now has, under its own number. Dropping it is what stops
        // every successful exchange from being rendered twice.
        if (claim(turn)) { accountedFor += 1; continue; }
        emitServerThrough(Math.min(accountedFor, serverTurns.length));
        out.push(turn);
    }
    emitServerThrough(serverTurns.length);
    return out;
}

/**
 * `turns` with the optimistic `shown` turn become the server's row `turnNumber`, once the answer says
 * that is the number the server kept it as.
 *
 * From then on it is that row, and a reconcile replaces it with the server's copy whatever words each
 * side holds: a decision is shown as the label of the control the person used and kept in the
 * server's words for it, which a match by text rendered twice. When a reconcile already brought the
 * server's row in, the optimistic copy is dropped instead.
 */
export function keptAs(
    turns: readonly ConversationTurnView[],
    shown: ConversationTurnView,
    turnNumber: number,
): ConversationTurnView[] {
    const serverHasIt = turns.some((turn) => turn.turnNumber === turnNumber && turn !== shown);
    return serverHasIt
        ? turns.filter((turn) => turn !== shown)
        : turns.map((turn) => (turn === shown ? { ...turn, turnNumber } : turn));
}
