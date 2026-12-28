// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// QI-002 gate — live updates via SSE only, never polling.
//
// Structural: no conversation module schedules a timer-based refetch. Behavioral: an
// out-of-band turn arrives via the injected subscribeTurns (full-session
// reconcile, idempotent), and the subscription is torn down on unmount.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

/**
 * The argument list of every call to `.<method>(` in `src`, by balanced parentheses: a scheduled task
 * is an arrow function whose own parentheses end no regex at the right place.
 */
function callsOf(src: string, method: string): string[] {
    const calls: string[] = [];
    const opener = new RegExp(`\\b${method}\\s*\\(`, 'g');
    for (let match = opener.exec(src); match !== null; match = opener.exec(src)) {
        let depth = 1;
        let at = match.index + match[0].length;
        while (at < src.length && depth > 0) {
            if (src[at] === '(') depth += 1;
            else if (src[at] === ')') depth -= 1;
            at += 1;
        }
        calls.push(src.slice(match.index + match[0].length, at - 1));
    }
    return calls;
}

/**
 * Is this `.every(…)` a scheduler's interval, `every(ms, task)`, rather than an array's
 * `every(predicate)`? An interval's first argument is a delay, never a function.
 */
function isInterval(args: string): boolean {
    let depth = 0;
    for (let at = 0; at < args.length; at += 1) {
        const c = args[at];
        if (c === '(' || c === '{' || c === '[') depth += 1;
        else if (c === ')' || c === '}' || c === ']') depth -= 1;
        else if (c === ',' && depth === 0) {
            const first = args.slice(0, at);
            return !/=>|\bfunction\b/.test(first);
        }
    }
    return false;
}

describe('QI-002 — SSE liveness, never polling', () => {
    // Time is the scheduler's, so a poll loop is `scheduler.every(…)`, or a task that reads
    // the session and is armed again by `scheduler.after(…)`. The dry run's report IS read again on
    // `after` — a report, never the session's turns.
    test('structural — no interval, and no scheduled read of the session, anywhere in the conversation module', () => {
        const dir = resolve(__dirname, '../../conversation');
        let scheduled = 0;
        for (const entry of readdirSync(dir)) {
            if (!/\.(ts|tsx)$/.test(entry)) continue;
            const src = readFileSync(join(dir, entry), 'utf8');
            expect(src, `${entry} must not poll`).not.toMatch(/\bsetInterval\s*\(/);
            expect(callsOf(src, 'every').filter(isInterval), `${entry} must not poll`).toEqual([]);
            for (const task of [...callsOf(src, 'after'), ...callsOf(src, 'setTimeout')]) {
                scheduled += 1;
                expect(task, `${entry} must not poll the session`).not.toMatch(/getSession/);
            }
        }
        // The census sees the one scheduled task the module has, so it is not reading nothing.
        expect(scheduled).toBeGreaterThan(0);
    });

    test('the census finds a scheduled read of the session, and an interval', () => {
        expect(callsOf('scheduler.after(POLL, () => { void fetcher.getSession(id).then(set); });', 'after')
            .some((task) => /getSession/.test(task))).toBe(true);
        expect(callsOf('const stop = scheduler.every(POLL_MS, () => { void refresh(); });', 'every').filter(isInterval)).toHaveLength(1);
        // An array's `every` is a predicate, not an interval.
        expect(callsOf('ok = rows.every((r) => r.done) && rows.every(isUnlabelled);', 'every').filter(isInterval)).toEqual([]);
    });

    test('an out-of-band turn arrives via subscribeTurns (reconcile), idempotent + torn down', async () => {
        const handle = installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        const view = render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        // first send opens a session → subscribeTurns subscribes
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        await waitFor(() => expect(handle.subscribeCount()).toBe(1));

        // an async assistant turn lands out-of-band: the server history now includes it
        handle.setSessionTurns([
            { turnNumber: 1, role: 'user', content: 'hi' },
            { turnNumber: 2, role: 'assistant', content: 'echo: hi' },
            { turnNumber: 3, role: 'assistant', content: 'async reply' },
        ]);
        handle.emitTurn(3);
        expect(await screen.findByText('async reply')).toBeInTheDocument();

        // a duplicate event does not duplicate the turn (reconcile is idempotent)
        handle.emitTurn(3);
        await waitFor(() => expect(screen.getAllByText('async reply')).toHaveLength(1));

        // unmount tears the subscription down
        view.unmount();
        expect(handle.unsubscribeCount()).toBe(1);
    });
});
