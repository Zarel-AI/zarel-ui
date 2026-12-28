// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The providers every @zarel-ai/react component reads: the stub primitives and a scheduler. The
// default render (`setup.ts`, `test-helpers.tsx`) hands each render a fresh manual scheduler that
// nobody advances, so a test that forgets to drive time sees nothing happen rather than waiting on
// the wall clock; a test that drives time hands its own `createManualScheduler()`.
import * as React from 'react';
import { PrimitivesProvider } from '../provider/index.js';
import { SchedulerProvider, createManualScheduler, type Scheduler } from '../scheduler/index.js';
import { testPrimitives } from './test-primitives.js';

export function testWrapper(scheduler: Scheduler = createManualScheduler()): React.FC<{ children?: React.ReactNode }> {
    return function TestWrapper({ children }) {
        return (
            <PrimitivesProvider value={testPrimitives}>
                <SchedulerProvider scheduler={scheduler}>{children}</SchedulerProvider>
            </PrimitivesProvider>
        );
    };
}
