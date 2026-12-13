// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { EntityTable } from '../../index';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    type MockSdk,
} from './test-helpers';

describe('<EntityTable> error state (US1)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders inline alert with role="alert" and fires onError when SDK rejects', async () => {
        const error = new Error('Network down');
        installMockSdk({
            list: vi.fn(async () => { throw error; }) as unknown as MockSdk['list'],
        });
        const onError = vi.fn();
        render(
            <RenderEnv>
                <EntityTable entity="tasks" onError={onError} />
            </RenderEnv>,
        );

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toMatch(/Network down/);
        await waitFor(() => expect(onError).toHaveBeenCalled());
        expect(onError.mock.calls[0]?.[0]).toBe(error);
    });

    it('fires onError exactly once per error, not on every re-render (FR-A06)', async () => {
        const error = new Error('Boom');
        installMockSdk({
            list: vi.fn(async () => { throw error; }) as unknown as MockSdk['list'],
        });
        const onError = vi.fn();
        // Wrap in a parent that re-renders frequently — without effect-gating,
        // each parent re-render would re-invoke onError during the child's
        // render pass.
        function Parent({ tick }: { tick: number }): JSX.Element {
            return (
                <RenderEnv>
                    <div data-testid={`tick-${tick}`}>
                        <EntityTable entity="tasks" onError={onError} />
                    </div>
                </RenderEnv>
            );
        }
        const { rerender } = render(<Parent tick={0} />);
        await screen.findByRole('alert');
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));

        // Three unrelated parent re-renders. None should trigger another onError.
        rerender(<Parent tick={1} />);
        rerender(<Parent tick={2} />);
        rerender(<Parent tick={3} />);

        // Yield a tick to let any spurious effects flush.
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(onError).toHaveBeenCalledTimes(1);
    });
});
