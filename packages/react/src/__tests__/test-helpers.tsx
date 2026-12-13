// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// spec-036: tests in @zarel-ai/react render components that require
// <PrimitivesProvider> and a <SchedulerProvider>. This helper wraps every render with a stub
// primitives implementation and a manual scheduler so individual tests don't need to.
// Re-exports the rest of @testing-library/react verbatim.
import * as React from 'react';
import { render as rtlRender, type RenderOptions, type RenderResult } from '@testing-library/react';
import { testWrapper } from './test-wrapper';

export function render(
    ui: React.ReactElement,
    options?: Omit<RenderOptions, 'wrapper'> & { wrapper?: RenderOptions['wrapper'] },
): RenderResult {
    if (options?.wrapper) {
        return rtlRender(ui, options);
    }
    return rtlRender(ui, { ...(options ?? {}), wrapper: testWrapper() });
}

export {
    screen, fireEvent, waitFor, waitForElementToBeRemoved, within, act, cleanup,
    getDefaultNormalizer, prettyDOM, getQueriesForElement, queries,
    type RenderOptions, type RenderResult,
} from '@testing-library/react';
