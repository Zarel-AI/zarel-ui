// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { createContext, useContext, type ReactNode } from 'react';
import type { Scheduler } from './scheduler.js';
import { browserScheduler } from './browser-scheduler.js';

const SchedulerContext = createContext<Scheduler | null>(null);

export interface SchedulerProviderProps {
    /** The time every component below reads. The browser's own timers when omitted. */
    readonly scheduler?: Scheduler;
    readonly children: ReactNode;
}

/** Hands its subtree the {@link Scheduler} it reads time from. Each application mounts it at its root. */
export function SchedulerProvider({ scheduler = browserScheduler, children }: SchedulerProviderProps): React.JSX.Element {
    return <SchedulerContext.Provider value={scheduler}>{children}</SchedulerContext.Provider>;
}

/**
 * The {@link Scheduler} of the nearest `<SchedulerProvider>`. Throws without one, the way
 * `usePrimitives()` does: a silent fallback to the browser's timers would be the ambient time this
 * port exists to remove, and a test that forgot the provider would wait on the wall clock again.
 */
export function useScheduler(): Scheduler {
    const scheduler = useContext(SchedulerContext);
    if (scheduler === null) throw new Error('common.schedulerProviderMissing');
    return scheduler;
}
