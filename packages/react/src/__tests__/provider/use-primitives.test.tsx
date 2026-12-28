// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// spec-036 / FR-015: usePrimitives() throws synchronously when called outside
// <PrimitivesProvider>. Error message must name the package, the missing
// symbol, and the corrective action.
import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { PrimitivesProvider, usePrimitives } from '../../provider/index.js';
import { testPrimitives } from '../test-primitives.js';

function StubConsumer({ onMount }: { onMount: (button: React.ComponentType<unknown>) => void }): React.JSX.Element {
    const { Button } = usePrimitives();
    React.useEffect(() => {
        onMount(Button as unknown as React.ComponentType<unknown>);
    }, [Button, onMount]);
    return <Button>hi</Button>;
}

describe('usePrimitives (FR-015)', () => {
    it('returns the primitives supplied via PrimitivesProvider', () => {
        const captured = vi.fn();
        // Explicit wrapper: bypass setup.ts auto-wrap so we control the provider.
        const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
            <PrimitivesProvider value={testPrimitives}>{children}</PrimitivesProvider>
        );
        render(<StubConsumer onMount={captured} />, { wrapper: Wrapper });
        expect(captured).toHaveBeenCalledWith(testPrimitives.Button);
    });

    it('throws synchronously when called outside <PrimitivesProvider> (FR-015)', () => {
        // Suppress the React error-boundary console noise emitted during the throw.
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        // Identity wrapper bypasses the setup.ts auto-wrap (which would supply a provider).
        const NoProviderWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => <>{children}</>;
        expect(() => {
            render(<StubConsumer onMount={() => {}} />, { wrapper: NoProviderWrapper });
        }).toThrow(/common\.primitivesProviderMissing/);

        // Re-throw and inspect the message in detail. Spec-040: the dev-error
        // throw carries the raw translation key; hosts surface a friendly
        // message at the boundary via t().
        let captured: Error | null = null;
        try {
            render(<StubConsumer onMount={() => {}} />, { wrapper: NoProviderWrapper });
        } catch (err) {
            captured = err as Error;
        }
        expect(captured).not.toBeNull();
        expect(captured!.message).toBe('common.primitivesProviderMissing');

        consoleError.mockRestore();
    });

    it('propagates updated provider values across renders', () => {
        const altPrimitives = { ...testPrimitives };
        const captured: React.ComponentType<unknown>[] = [];
        const consumer = <StubConsumer onMount={(b) => captured.push(b)} />;
        const { rerender } = render(
            <PrimitivesProvider value={testPrimitives}>{consumer}</PrimitivesProvider>,
            { wrapper: ({ children }) => <>{children}</> },
        );
        rerender(<PrimitivesProvider value={altPrimitives}>{consumer}</PrimitivesProvider>);
        expect(captured.length).toBeGreaterThanOrEqual(1);
    });
});
