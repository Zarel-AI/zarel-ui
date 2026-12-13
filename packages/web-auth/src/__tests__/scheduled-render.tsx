// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <AuthProvider> reads its time from the host's <SchedulerProvider>. These tests hand it a
// manual scheduler and move time by hand, so no case waits on the wall clock.
import * as React from 'react';
import { act, render, type RenderResult } from '@testing-library/react';
import { SchedulerProvider, createManualScheduler, type ManualScheduler } from '@zarel-ai/react';

/** A manual scheduler, a render that mounts under it, and the step that moves its time. */
export interface ScheduledRender {
    readonly clock: ManualScheduler;
    render(ui: React.ReactElement): RenderResult;
    /**
     * Renders `ui` under `<React.StrictMode>` as the ROOT element, the scheduler inside it. A
     * StrictMode below any other component runs each effect once: measured, the mount
     * refresh ran 1 time under a StrictMode inside the wrapper, or inside a wrapper component, and 2
     * times with StrictMode as the element handed to `render`. A test of the double mount must come
     * through here.
     */
    renderStrict(ui: React.ReactElement): RenderResult;
    /**
     * Moves time forward by `ms`, then lets what that ran settle: a refresh's promise answers, its
     * effect arms the next task, and one that falls due now (a retry at a delay of zero) runs too.
     * Bounded, so a provider that re-arms at zero for ever still returns.
     */
    advance(ms: number): Promise<void>;
}

const SETTLE_ROUNDS = 5;

export function scheduledRender(startAt = 1_700_000_000_000): ScheduledRender {
    const clock = createManualScheduler(startAt);
    const Wrapper = ({ children }: { children?: React.ReactNode }): React.JSX.Element => (
        <SchedulerProvider scheduler={clock}>{children}</SchedulerProvider>
    );
    return {
        clock,
        render: (ui) => render(ui, { wrapper: Wrapper }),
        renderStrict: (ui) => render(<React.StrictMode><Wrapper>{ui}</Wrapper></React.StrictMode>),
        async advance(ms): Promise<void> {
            for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
                await act(async () => { clock.advance(round === 0 ? ms : 0); });
            }
        },
    };
}
