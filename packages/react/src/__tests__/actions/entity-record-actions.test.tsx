// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec 016 / M5 — `<EntityRecordActions>` thin wrapper tests.
 */
import * as React from 'react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityRecordActions } from '../../index.js';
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

describe('<EntityRecordActions>', () => {
    let fetcher: MockActionsFetcher;

    beforeEach(() => {
        fetcher = installMockFetcher();
    });
    afterEach(() => {
        uninstallMockFetcher();
        vi.restoreAllMocks();
    });

    it('forwards entity + recordId to <EntityActions>', async () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'cancel', entity: 'orders', verb: 'read' }),
        ]);
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog}>
                <EntityRecordActions entity="orders" recordId={99} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-cancel'));
        await new Promise((r) => setTimeout(r, 0));
        expect(fetcher.dispatch).toHaveBeenCalledWith('cancel', expect.objectContaining({ record_id: 99 }));
    });

    it('throws clear dev error when recordId is null', () => {
        // The throw happens inside render — capture via spy on console.error.
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        expect(() => render(
            <RenderEnv>
                {/* @ts-expect-error — testing the runtime error path */}
                <EntityRecordActions entity="orders" recordId={null} />
            </RenderEnv>,
        )).toThrow(/non-null.*recordId/);
        errSpy.mockRestore();
    });

    it('renders nothing when catalog has no actions for the entity', () => {
        const catalog = buildCatalogWithActions([]);
        const { container } = render(
            <RenderEnv catalog={catalog}>
                <EntityRecordActions entity="orders" recordId={5} />
            </RenderEnv>,
        );
        expect(container.querySelector('[data-testid="entity-actions-panel"]')).toBeNull();
    });

    it('messages override flows through via host t()', () => {
        const catalog = buildCatalogWithActions([
            makeAction({ name: 'cancel', entity: 'orders', verb: 'update' }),
        ]);
        const overrides: Record<string, string> = {
            'actions.panelHeader': 'Per-record actions',
        };
        const t = (key: string): string => overrides[key] ?? key;
        // Spec-040: per-component `messages` prop was removed; hosts inject
        // overrides through I18nProvider.
        const Wrapper = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
            <PrimitivesProvider value={testPrimitives}>
                <I18nProvider value={{ locale: 'en', t }}>{children}</I18nProvider>
            </PrimitivesProvider>
        );
        render(
            <RenderEnv catalog={catalog}>
                <EntityRecordActions entity="orders" recordId={5} />
            </RenderEnv>,
            { wrapper: Wrapper },
        );
        expect(screen.getByText('Per-record actions')).toBeInTheDocument();
    });
});
