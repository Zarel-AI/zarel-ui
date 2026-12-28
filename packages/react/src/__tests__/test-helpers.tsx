// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// spec-036: tests in @zarel-ai/react render components that require
// <PrimitivesProvider> and a <SchedulerProvider>. This helper wraps every render with a stub
// primitives implementation and a manual scheduler so individual tests don't need to.
// Re-exports the rest of @testing-library/react verbatim.
import * as React from 'react';
import { render as rtlRender, type RenderOptions, type RenderResult } from '@testing-library/react';
import { testWrapper } from './test-wrapper.js';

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

/**
 * A relative import's specifier as the module is named, for a test that reads source text: the sources spell it the way
 * `nodenext` does (`./x.js`, `./dir/index.js`), and an allow-list names the module (`./x`, `./dir`).
 */
export function moduleNamed(specifier: string): string {
    return specifier.replace(/\/index\.js$/, '').replace(/\.js$/, '');
}
