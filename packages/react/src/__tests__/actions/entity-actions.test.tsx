// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec 016 / M5 — `<EntityActions>` drop-in tests.
 */
import * as React from 'react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZarelAPIError } from '@zarel-ai/sdk';
import { EntityActions } from '../../index.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { PrimitivesProvider } from '../../provider/index.js';
import { testPrimitives } from '../test-primitives.js';
import {
    RenderEnv,
    buildCatalogWithActions,
    installMockFetcher,
    uninstallMockFetcher,
    makeAction,
    type MockActionsFetcher,
} from './test-helpers.js';

describe('<EntityActions>', () => {
    let fetcher: MockActionsFetcher;

    beforeEach(() => {
        fetcher = installMockFetcher();
    });
    afterEach(() => {
        uninstallMockFetcher();
        vi.restoreAllMocks();
    });

    it('renders one button per matching action when catalog has entries', () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'place_order', entity: 'orders', verb: 'create' }),
            makeAction({ name: 'list_orders', entity: 'orders', verb: 'list' }),
        ]);
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );
        expect(screen.getByTestId('entity-action-button-place_order')).toBeInTheDocument();
        expect(screen.getByTestId('entity-action-button-list_orders')).toBeInTheDocument();
    });

    it('a record carries the actions that name one, the entity panel the ones that do not', () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'place_order', entity: 'orders', verb: 'create' }),
            makeAction({ name: 'cancel_order', entity: 'orders', verb: 'update' }),
            makeAction({ name: 'purge_order', entity: 'orders', verb: 'delete' }),
        ]);
        const { rerender } = render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );
        expect(screen.getByTestId('entity-action-button-place_order')).toBeInTheDocument();
        expect(screen.queryByTestId('entity-action-button-cancel_order')).toBeNull();
        expect(screen.queryByTestId('entity-action-button-purge_order')).toBeNull();
        rerender(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" recordId={42} />
            </RenderEnv>,
        );
        expect(screen.queryByTestId('entity-action-button-place_order')).toBeNull();
        expect(screen.getByTestId('entity-action-button-cancel_order')).toBeInTheDocument();
        expect(screen.getByTestId('entity-action-button-purge_order')).toBeInTheDocument();
    });

    it('renders nothing when catalog has no actions for the entity (FR-A03)', () => {
        const catalog = buildCatalogWithActions([]);
        const { container } = render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );
        // No section, no panel header — silent absence.
        expect(container.querySelector('[data-testid="entity-actions-panel"]')).toBeNull();
    });

    it('dispatches an action that takes no input directly, without a dialog (FR-C01)', async () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'place_order', entity: 'orders', verb: 'list' }),
        ]);
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-place_order'));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(1));
        expect(fetcher.dispatch).toHaveBeenCalledWith('place_order', expect.objectContaining({ record_id: null }));
        // Dialog never rendered.
        expect(screen.queryByTestId('action-confirm-submit')).toBeNull();
    });

    it('opens the confirmation dialog for a delete', async () => {
        const catalog = buildCatalogWithActions([
            makeAction({
                name: 'cancel_booking',
                entity: 'orders',
                verb: 'delete',
                description: 'Cancels and refunds',
            }),
        ]);
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" recordId={42} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-cancel_booking'));

        // Dialog opens.
        expect(await screen.findByTestId('action-confirm-submit')).toBeInTheDocument();
        // Dispatch NOT called yet.
        expect(fetcher.dispatch).not.toHaveBeenCalled();
        // Description rendered inside the dialog. Note that the button text
        // also reads from description (default buttonLabel fallback), so we
        // check the dialog's title region carries the action label.
        expect(screen.getByText(/Confirm action/)).toBeInTheDocument();
    });

    it('opens the confirmation dialog for a delete, whatever the action is named (FR-C01.b)', async () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'purge_record', entity: 'orders', verb: 'delete' }),
        ]);
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" recordId={42} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-purge_record'));
        expect(await screen.findByTestId('action-confirm-submit')).toBeInTheDocument();
    });

    it('confirm button in dialog dispatches and closes on success', async () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'cancel_booking', entity: 'orders', verb: 'delete' }),
        ]);
        const user = userEvent.setup();
        const onSuccess = vi.fn();
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" recordId={42} onSuccess={onSuccess} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-cancel_booking'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(1));
        expect(fetcher.dispatch).toHaveBeenCalledWith('cancel_booking', expect.objectContaining({ record_id: 42 }));
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        // Dialog closed after success.
        await waitFor(() => expect(screen.queryByTestId('action-confirm-submit')).toBeNull());
    });

    it('Cancel button closes dialog without dispatching', async () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'cancel_booking', entity: 'orders', verb: 'delete' }),
        ]);
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" recordId={42} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-cancel_booking'));
        await user.click(await screen.findByTestId('action-confirm-cancel'));

        await waitFor(() => expect(screen.queryByTestId('action-confirm-cancel')).toBeNull());
        expect(fetcher.dispatch).not.toHaveBeenCalled();
    });

    it('keeps dialog open and shows inline error on dispatch failure', async () => {
        fetcher.dispatch.mockRejectedValueOnce(new ZarelAPIError(403, 'authorization_error', 'action_unauthorized', 'forbidden by role', 'r-1'));
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'cancel_booking', entity: 'orders', verb: 'delete' }),
        ]);
        const user = userEvent.setup();
        const onError = vi.fn();
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" recordId={42} onError={onError} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-cancel_booking'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
        // Dialog still open.
        expect(screen.getByTestId('action-confirm-submit')).toBeInTheDocument();
        // Inline alert rendered.
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/forbidden by role/);
    });

    it('aria-label on each button reflects action name + verb', () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'place_order', entity: 'orders', verb: 'create' }),
        ]);
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );
        expect(screen.getByLabelText('place_order (create)')).toBeInTheDocument();
    });

    it('panel header switches between record and entity-level copy', () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'place_order', entity: 'orders', verb: 'create' }),
            makeAction({ name: 'cancel_order', entity: 'orders', verb: 'update' }),
        ]);
        const { rerender } = render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" recordId={42} />
            </RenderEnv>,
        );
        expect(screen.getByText('Actions')).toBeInTheDocument();
        rerender(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );
        expect(screen.getByText('Entity actions')).toBeInTheDocument();
    });

    it('messages override flows through to panel header via host t()', () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'place_order', entity: 'orders', verb: 'create', description: 'Place an order' }),
        ]);
        const overrides: Record<string, string> = {
            'actions.panelHeader': 'Custom Header',
            'actions.entityPanelHeader': 'Custom Entity Header',
        };
        const t = (key: string): string => overrides[key] ?? key;
        // Spec-040: per-component `messages` prop and `buttonLabel` factory
        // were removed. Hosts inject overrides through I18nProvider; the
        // button label now reads `action.description ?? action.name` inline.
        const Wrapper = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
            <PrimitivesProvider value={testPrimitives}>
                <I18nProvider value={{ locale: 'en', t }}>{children}</I18nProvider>
            </PrimitivesProvider>
        );
        render(
            <RenderEnv catalog={catalog}>
                <EntityActions entity="orders" />
            </RenderEnv>,
            { wrapper: Wrapper },
        );
        expect(screen.getByText('Custom Entity Header')).toBeInTheDocument();
        // Button label is the action description (no catalog key in the new
        // component). Assert it renders as supplied by the action tool.
        expect(screen.getByText('Place an order')).toBeInTheDocument();
    });

    // Suppress vitest console noise on async background actions.
    void act;
});
