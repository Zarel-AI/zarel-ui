// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { Scheduler } from './scheduler.js';

/** The longest delay a browser timer can count. Past it the delay overflows and the timer fires at once. */
export const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

/** A delay the browser counts as asked: never past what it can count, so a long wait is cut short rather than skipped. */
const countable = (ms: number): number => Math.min(MAX_TIMER_DELAY_MS, ms);

/**
 * The real adapter: the browser's own timers and clock. It is the only code in the UI that calls
 * `setTimeout` or `setInterval` — `zarel/no-ambient-timer` refuses them everywhere else — and
 * so the one place that knows what a browser timer cannot count.
 */
export const browserScheduler: Scheduler = {
    after(ms, task) {
        const id = setTimeout(task, countable(ms));
        return (): void => { clearTimeout(id); };
    },
    every(ms, task) {
        const id = setInterval(task, countable(ms));
        return (): void => { clearInterval(id); };
    },
    now: () => Date.now(),
};
