// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `/vitest`, not the bare entry. The generic import registers the MATCHERS at runtime but not
// their TYPE augmentation for vitest's `Assertion`, so `toBeInTheDocument` type-checked only
// while an older vitest happened to widen it. Under vitest 5 the build fails with TS2339 on
// every jest-dom matcher, which is the augmentation being missing rather than the matcher.
import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';
import type { ReactElement } from 'react';
import type { RenderOptions, RenderResult } from '@testing-library/react';
import { testWrapper } from './test-wrapper.js';

// spec-036 / FR-002: every @zarel-ai/react component requires <PrimitivesProvider>, and since
// a <SchedulerProvider>. To avoid touching 47 existing test files, redirect
// @testing-library/react's `render` through a wrapper that mounts the in-package test-primitives
// stub and a manual scheduler nobody advances. Explicit `wrapper` in render options is preserved.
vi.mock('@testing-library/react', async () => {
    const actual = await vi.importActual<typeof import('@testing-library/react')>('@testing-library/react');
    // `render` is overloaded, so the wrapper states the one form the tests call: an element and its options.
    const wrappedRender = (ui: ReactElement, options?: RenderOptions): RenderResult => {
        if (options?.wrapper) {
            return actual.render(ui, options);
        }
        return actual.render(ui, { ...(options ?? {}), wrapper: testWrapper() });
    };
    return { ...actual, render: wrappedRender };
});

// Polyfills for jsdom + Radix UI compatibility.
// Radix Select uses Pointer Capture APIs which jsdom does not implement.
if (typeof Element !== 'undefined') {
    if (!Element.prototype.hasPointerCapture) {
        Element.prototype.hasPointerCapture = (): boolean => false;
    }
    if (!Element.prototype.releasePointerCapture) {
        Element.prototype.releasePointerCapture = (): void => {};
    }
    if (!Element.prototype.scrollIntoView) {
        Element.prototype.scrollIntoView = (): void => {};
    }
}

// ResizeObserver polyfill — required by @xyflow/react (M6) and other libraries that
// observe element size changes. jsdom does not implement it.
if (typeof globalThis !== 'undefined' && !(globalThis as { ResizeObserver?: unknown }).ResizeObserver) {
    class ResizeObserverPolyfill {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    }
    (globalThis as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverPolyfill;
}

// DOMMatrixReadOnly polyfill — @xyflow/react's transform helpers use it.
if (typeof globalThis !== 'undefined' && !(globalThis as { DOMMatrixReadOnly?: unknown }).DOMMatrixReadOnly) {
    class DOMMatrixReadOnlyPolyfill {
        m22 = 1;
        constructor(_init?: string) {}
    }
    (globalThis as { DOMMatrixReadOnly: unknown }).DOMMatrixReadOnly = DOMMatrixReadOnlyPolyfill;
}
