// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { Scheduler } from './scheduler.js';

/** A {@link Scheduler} whose time moves only when it is told to. */
export interface ManualScheduler extends Scheduler {
    /**
     * Moves time forward by `ms`, running every task that falls due on the way, in the order they
     * fall due — a task armed by another task runs too, if it falls due inside the window.
     */
    advance(ms: number): void;
    /** How many tasks are armed and not yet run or cancelled. */
    pending(): number;
}

interface Armed {
    due: number;
    readonly seq: number;
    readonly task: () => void;
    /** Re-armed this far after each run; `undefined` for a one-shot task. */
    readonly period: number | undefined;
}

/**
 * The scheduler a test drives: nothing runs until `advance(ms)` says time has passed, so no
 * case waits on the wall clock and none depends on how loaded the machine is. Exported from the
 * package rather than copied into each one's test support: every package that renders a timed
 * component drives it through this one implementation.
 */
/**
 * Refuses a delay that is not a finite, non-negative number of milliseconds. A `NaN` window would
 * read every armed task as due and an interval would run for ever, synchronously, where no test
 * timeout reaches; a negative one would move the clock back.
 */
function countable(ms: number): number {
    if (!Number.isFinite(ms) || ms < 0) throw new Error('common.schedulerDelayInvalid');
    return ms;
}

export function createManualScheduler(startAt = 0): ManualScheduler {
    let clock = startAt;
    let seq = 0;
    const armed = new Set<Armed>();
    const arm = (ms: number, task: () => void, period: number | undefined): (() => void) => {
        countable(ms);
        const entry: Armed = { due: clock + ms, seq: seq++, task, period };
        armed.add(entry);
        return (): void => { armed.delete(entry); };
    };
    const nextDue = (until: number): Armed | undefined => {
        let next: Armed | undefined;
        for (const entry of armed) {
            if (entry.due > until) continue;
            if (next === undefined || entry.due < next.due || (entry.due === next.due && entry.seq < next.seq)) next = entry;
        }
        return next;
    };
    return {
        after: (ms, task) => arm(ms, task, undefined),
        every: (ms, task) => arm(ms, task, Math.max(1, ms)),
        now: () => clock,
        pending: () => armed.size,
        advance(ms): void {
            const until = clock + countable(ms);
            for (let entry = nextDue(until); entry !== undefined; entry = nextDue(until)) {
                clock = entry.due;
                if (entry.period === undefined) armed.delete(entry);
                else entry.due += entry.period;
                entry.task();
            }
            clock = until;
        },
    };
}
