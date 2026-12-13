// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno

/** Lets go of what a {@link Scheduler} armed. Calling it again, or after the task ran, does nothing. */
export type CancelScheduled = () => void;

/**
 * Time, as UI code reads it. A component that waits — a poll, a debounce, a retry, a
 * refresh — asks this port, read from context through `useScheduler()`, and never the global
 * timers: time that is ambient cannot be driven by a test, so a test had to wait for it on the
 * wall clock and missed under load. `browserScheduler` is the one adapter that calls the browser's
 * timers; `createManualScheduler` is the one a test advances by hand.
 */
export interface Scheduler {
    /** Runs `task` once, `ms` from now. */
    after(ms: number, task: () => void): CancelScheduled;
    /** Runs `task` every `ms`, the first time `ms` from now. */
    every(ms: number, task: () => void): CancelScheduled;
    /** The current instant, in milliseconds since the epoch. */
    now(): number;
}
