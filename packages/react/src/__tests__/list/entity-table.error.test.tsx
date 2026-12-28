// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    type MockSdk,
} from './test-helpers.js';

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

    it('says a search past its limit in words, with what to do (ADR-0153 Amendment 20)', async () => {
        const tooWide = Object.assign(new Error('The search over sealed values of \'tasks\' reaches more than 10000 records'), { name: 'ZarelAPIError', code: 'search_too_wide', status: 400 });
        installMockSdk({ list: vi.fn(async () => { throw tooWide; }) as unknown as MockSdk['list'] });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toBe('This search looks at more than 10,000 records. Add a filter that is not on a personal field, such as a status or a date, to narrow it.');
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
