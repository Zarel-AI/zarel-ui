// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec 016 / M5 — `<EntityActionsProvider>` + `useEntityActions` compound API tests.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityActionsProvider, useEntityActions } from '../../index.js';
import {
    RenderEnv,
    buildCatalogWithActions,
    installMockFetcher,
    uninstallMockFetcher,
    makeAction,
    type MockActionsFetcher,
} from './test-helpers.js';

function CustomBar(): React.JSX.Element {
    const ctx = useEntityActions();
    return (
        <div>
            <span data-testid="action-count">{ctx.actions.length}</span>
            <span data-testid="dispatching">{ctx.dispatching ?? 'idle'}</span>
            <span data-testid="error-code">{ctx.error?.code ?? ''}</span>
            {ctx.actions.map((a) => (
                <button
                    key={a.name}
                    type="button"
                    onClick={() => { void ctx.dispatchAction(a.name, { payload: { source: 'compound' } }); }}
                    data-testid={`compound-button-${a.name}`}
                >
                    {a.name}
                </button>
            ))}
        </div>
    );
}

describe('<EntityActionsProvider> + useEntityActions', () => {
    let fetcher: MockActionsFetcher;

    beforeEach(() => { fetcher = installMockFetcher(); });
    afterEach(() => { uninstallMockFetcher(); vi.restoreAllMocks(); });

    it('exposes the filtered actions via the hook, separated by verb on the record', () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'a1', entity: 'orders', verb: 'create' }),
            makeAction({ name: 'a2', entity: 'orders', verb: 'update' }),
        ]);
        const { rerender } = render(
            <RenderEnv catalog={catalog}>
                <EntityActionsProvider entity="orders">
                    <CustomBar />
                </EntityActionsProvider>
            </RenderEnv>,
        );
        expect(screen.getByTestId('action-count').textContent).toBe('1');
        expect(screen.getByTestId('compound-button-a1')).toBeTruthy();
        rerender(
            <RenderEnv catalog={catalog}>
                <EntityActionsProvider entity="orders" recordId={42}>
                    <CustomBar />
                </EntityActionsProvider>
            </RenderEnv>,
        );
        expect(screen.getByTestId('action-count').textContent).toBe('1');
        expect(screen.getByTestId('compound-button-a2')).toBeTruthy();
    });

    it('dispatchAction forwards through the registered fetcher', async () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'a1', entity: 'orders', verb: 'update' }),
        ]);
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog}>
                <EntityActionsProvider entity="orders" recordId={42}>
                    <CustomBar />
                </EntityActionsProvider>
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('compound-button-a1'));
        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(1));
        expect(fetcher.dispatch).toHaveBeenCalledWith('a1', expect.objectContaining({ record_id: 42, payload: { source: 'compound' } }));
    });

    it('throws when useEntityActions is called outside the provider', () => {
        // Suppress the React error boundary console.error noise.
        const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        function Bare(): React.JSX.Element {
            useEntityActions();
            return <div />;
        }
        expect(() => render(<Bare />)).toThrow(/inside <EntityActionsProvider>/);
        spy.mockRestore();
    });
});
