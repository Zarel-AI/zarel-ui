// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The turn-created SSE reconcile (ADR-0104 liveness). Pure, so the orderings and the
 * duplications the defect is about can be stated as data rather than driven through a provider
 * and an event stream.
 *
 * ══ THE MEASURED ACCOUNT LIVES HERE, NOT IN THE MODULE ══
 *
 * `@zarel-ai/react` is PUBLIC and this repository is private, so a comment in `src/conversation/`
 * reaches npmjs.com and a consumer's editor through the emitted `.d.ts` — where an `ADR-` or a
 * `#` cites a document nobody outside can open. `lint-a-shipped-file-names-no-internal-id` caught
 * exactly that on the first version of this file. A test is not packed (`files: ["dist", …]`), so
 * this is where the history belongs.
 *
 * ── WHAT IT USED TO BE ──
 *
 * `[...serverTurns, ...prev.filter((t) => t.error)]`. That keeps a client-only ERROR turn — a 4xx
 * surfaced in-thread has no server row — and drops the QUESTION that drew it, because a user turn
 * carries no `error`. Measured: a guest asks Q1 and is refused before a session row exists, asks
 * Q2, and Q2's event arrives. The transcript becomes `[Q2-user, Q2-assistant, refusal]` — Q1 gone,
 * its refusal reordered under a question it was not an answer to.
 *
 * ── AND WHY THE PREDICATE IS NOT A FLAG ──
 *
 * The first repair marked the user turn `unpersisted` when its send failed, on the premise that a
 * refused send persists nothing. FALSE on the runtime plane: `RuntimeConversationDomain.create`
 * appends the user turn BEFORE the turn can fail, `ConversationService`'s catch appends an
 * assistant error turn beside it and still answers HTTP 200 with `success: false`, and
 * `handleHardRefusal` — the regulated refusal the fix was named for — returns `success: true` and
 * never reaches that branch. The flag would have rendered the question twice.
 *
 * ── AND WHY THE COUNTER COUNTS WHAT IT COUNTS ──
 *
 * It advanced only on positive ids. An optimistic turn the server HAS also accounts for a server
 * row, so a refusal after a still-optimistic exchange jumped above it.
 */

import { keptAs, reconcileTurns } from '../../conversation/reconcile-turns.js';
import type { ConversationTurnView } from '../../conversation/types.js';

const server = (n: number, role: 'user' | 'assistant', content: string): ConversationTurnView =>
    ({ turnNumber: n, role, content });
const local = (n: number, role: 'user' | 'assistant' | 'system', content: string,
    flags: Partial<ConversationTurnView> = {}): ConversationTurnView =>
    ({ turnNumber: -n, role, content, ...flags });

const text = (turns: readonly ConversationTurnView[]): string[] => turns.map((t) => t.content);

describe('reconcileTurns', () => {
    it('THE DEFECT: keeps the refused question, not just its refusal', () => {
        // Refused before any session row exists, so the server has neither turn. Before the fix
        // this answered ['Q2','A2','refused'] — Q1 gone, its refusal under a question it did not
        // answer.
        const prev = [
            local(1, 'user', 'Q1'),
            local(2, 'assistant', 'refused', { error: true }),
            local(3, 'user', 'Q2'),
            local(4, 'assistant', 'A2'),
        ];
        expect(text(reconcileTurns(prev, [server(1, 'user', 'Q2'), server(2, 'assistant', 'A2')])))
            .toEqual(['Q1', 'refused', 'Q2', 'A2']);
    });

    it('does NOT render the question twice when the server persisted it (from review)', () => {
        // THE REGRESSION THE FIRST REPAIR WOULD HAVE SHIPPED. `RuntimeConversationDomain.create`
        // appends the user turn BEFORE the turn can fail, and the service's catch appends an
        // assistant error turn beside it and still answers HTTP 200 with `success: false`. The
        // client's texts on that path come FROM that response, so both match and both drop.
        const errorText = 'I encountered an error processing your request: boom';
        const prev = [local(1, 'user', 'Q1'), local(2, 'assistant', errorText, { error: true })];
        const out = reconcileTurns(prev, [server(1, 'user', 'Q1'), server(2, 'assistant', errorText)]);
        expect(text(out)).toEqual(['Q1', errorText]);
        expect(out.map((t) => t.turnNumber)).toEqual([1, 2]);
    });

    it('keeps a refusal that followed a still-OPTIMISTIC exchange under it, not above it', () => {
        // The ordering case a rule counting only positive ids got wrong (from review): the first
        // exchange is still local because its event was missed, so it advanced no counter and the
        // kept pair jumped to the top. Measured before the fix: ['Q2','refused','Q1','A1'].
        const prev = [
            local(1, 'user', 'Q1'),
            local(2, 'assistant', 'A1'),
            local(3, 'user', 'Q2'),
            local(4, 'assistant', 'refused', { error: true }),
        ];
        expect(text(reconcileTurns(prev, [server(1, 'user', 'Q1'), server(2, 'assistant', 'A1')])))
            .toEqual(['Q1', 'A1', 'Q2', 'refused']);
    });

    it('keeps a refusal that followed a RECONCILED exchange under it too', () => {
        const prev = [
            server(1, 'user', 'Q1'),
            server(2, 'assistant', 'A1'),
            local(3, 'user', 'Q2'),
            local(4, 'assistant', 'refused', { error: true }),
        ];
        expect(text(reconcileTurns(prev, [server(1, 'user', 'Q1'), server(2, 'assistant', 'A1')])))
            .toEqual(['Q1', 'A1', 'Q2', 'refused']);
    });

    it('does not duplicate a local turn the server now has', () => {
        const prev = [local(1, 'user', 'Q1'), local(2, 'assistant', 'A1')];
        const out = reconcileTurns(prev, [server(1, 'user', 'Q1'), server(2, 'assistant', 'A1')]);
        expect(text(out)).toEqual(['Q1', 'A1']);
        expect(out.map((t) => t.turnNumber)).toEqual([1, 2]);
    });

    it('claims one server row per local copy when the reader repeats themselves', () => {
        // Why the match is a MULTISET: two identical questions have two server rows, and a set
        // would drop both local copies against the first.
        const prev = [local(1, 'user', 'hola'), local(2, 'user', 'hola'), local(3, 'user', 'hola')];
        expect(text(reconcileTurns(prev, [server(1, 'user', 'hola'), server(2, 'user', 'hola')])))
            .toEqual(['hola', 'hola', 'hola']);
    });

    it('does not match the same words spoken by the other side', () => {
        // The key is role AND text: a one-word answer that happens to equal the question is two
        // turns, not one, and claiming across roles would delete the reader's own words.
        const out = reconcileTurns([local(1, 'assistant', 'ok', { error: true })], [server(1, 'user', 'ok')]);
        expect(out.map((t) => `${t.role}:${t.content}`)).toEqual(['assistant:ok', 'user:ok']);
    });

    it('keeps a system confirmation the server will never have (from review)', () => {
        // `appendSystemMessage` mints "applied vN" with neither flag. The old filter deleted it at
        // the next event; the predicate is now about what the server SAYS, so it survives.
        const prev = [server(1, 'user', 'Q1'), server(2, 'assistant', 'A1'), local(1, 'system', 'applied v3')];
        expect(text(reconcileTurns(prev, [server(1, 'user', 'Q1'), server(2, 'assistant', 'A1')])))
            .toEqual(['Q1', 'A1', 'applied v3']);
    });

    it('takes the server’s copy of a row it already showed', () => {
        const prev = [server(1, 'user', 'Q1'), server(2, 'assistant', 'stale')];
        expect(text(reconcileTurns(prev, [server(1, 'user', 'Q1'), server(2, 'assistant', 'fresh')])))
            .toEqual(['Q1', 'fresh']);
    });

    it('adds server rows this client never had, at the end', () => {
        expect(text(reconcileTurns([server(1, 'user', 'Q1')],
            [server(1, 'user', 'Q1'), server(2, 'assistant', 'A1')]))).toEqual(['Q1', 'A1']);
    });

    it('is the identity on a transcript with nothing client-only', () => {
        const serverTurns = [server(1, 'user', 'Q1'), server(2, 'assistant', 'A1')];
        expect(reconcileTurns(serverTurns, serverTurns)).toEqual(serverTurns);
    });

    it('keeps a refusal when the server has nothing at all', () => {
        const prev = [local(1, 'user', 'Q1'), local(2, 'assistant', 'refused', { error: true })];
        expect(text(reconcileTurns(prev, []))).toEqual(['Q1', 'refused']);
    });
});

/**
 * A decision is shown as the label of the control the person used (`Confirmar`) and kept by the
 * server in its own words for it. Matched by text, the two were two turns, and the Desk rendered
 * `Confirmar` and `confirm` one under the other. The answer names the number the server kept the
 * turn as, and the optimistic turn is that row from then on.
 */
describe('keptAs', () => {
    it('THE DEFECT: a decision is one turn when the server keeps it in other words', () => {
        const shown = local(1, 'user', 'Confirmar');
        const turns = keptAs([server(1, 'user', 'Q1'), server(2, 'assistant', 'A1'), shown], shown, 3);
        expect(text(reconcileTurns(turns, [
            server(1, 'user', 'Q1'), server(2, 'assistant', 'A1'), server(3, 'user', 'Confirm'), server(4, 'assistant', 'Done.'),
        ]))).toEqual(['Q1', 'A1', 'Confirm', 'Done.']);
    });

    it('drops the optimistic copy when a reconcile already brought the server row in', () => {
        const shown = local(1, 'user', 'Confirmar');
        const reconciled = reconcileTurns([server(1, 'user', 'Q1'), shown], [server(1, 'user', 'Q1'), server(2, 'user', 'Confirm')]);
        expect(text(reconciled)).toEqual(['Q1', 'Confirmar', 'Confirm']);
        expect(text(keptAs(reconciled, shown, 2))).toEqual(['Q1', 'Confirm']);
    });

    it('leaves every other turn as it was', () => {
        const shown = local(2, 'user', 'Q2');
        const refusal = local(1, 'assistant', 'refused', { error: true });
        expect(keptAs([refusal, shown], shown, 5)).toEqual([refusal, { ...shown, turnNumber: 5 }]);
    });
});
