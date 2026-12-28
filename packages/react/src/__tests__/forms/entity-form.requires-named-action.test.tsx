// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityForm, EntityFormProvider } from '../../index.js';
import { DefaultFormLayout } from '../../forms/default-form-layout.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, buildCatalog, type MockSdk } from './test-helpers.js';

/**
 * The default submit writes through the bare `/runtime/records` surface, which refuses a
 * verb carrying a named action `action_required`. The catalogue says which verbs those are
 * (`requires_named_action`), and the form reads it instead of offering a Save that cannot succeed.
 */
function catalogGoverning(verb: 'create' | 'update'): UserToolCatalog {
    const catalog = buildCatalog();
    return {
        ...catalog,
        entities: catalog.entities.map((e) => ({
            ...e,
            actions: e.actions.map((a) => (a.action === verb ? { ...a, requires_named_action: true as const } : a)),
        })),
    };
}

describe('<EntityForm> on a verb carrying a named action', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('offers no Save for a create the bare surface refuses, and says why', () => {
        render(
            <RenderEnv catalog={catalogGoverning('create')}>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        expect(screen.getByRole('alert').textContent).toMatch(/written through its actions/);
        expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
    });

    it('reads the flag for the form\'s OWN verb — a governed update leaves create alone', async () => {
        render(
            <RenderEnv catalog={catalogGoverning('update')}>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        expect(await screen.findByRole('button', { name: /save/i })).toBeInTheDocument();
    });

    it('withholds a governed update too', () => {
        render(
            <RenderEnv catalog={catalogGoverning('update')}>
                <EntityForm entity="tasks" mode="update" initialValues={{ title: 'x' }} recordId={1} />
            </RenderEnv>,
        );

        expect(screen.getByRole('alert').textContent).toMatch(/written through its actions/);
        expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
    });

    it('renders the form when the caller supplies its own submitFn — it owns the mutation', async () => {
        const submitFn = vi.fn();
        render(
            <RenderEnv catalog={catalogGoverning('create')}>
                <EntityForm entity="tasks" mode="create" submitFn={submitFn} />
            </RenderEnv>,
        );

        expect(await screen.findByRole('button', { name: /save/i })).toBeInTheDocument();
    });

    it('a COMPOSED provider sends no write on its default path, and says why', async () => {
        // `<EntityFormProvider>` has no up-front alert of its own — a consumer composes the body —
        // so the default submit is where the refusal is caught, before the SDK is called.
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalogGoverning('create')}>
                <EntityFormProvider entity="tasks" mode="create">
                    <DefaultFormLayout />
                </EntityFormProvider>
            </RenderEnv>,
        );

        await user.type(await screen.findByLabelText(/Title/), 'Buy milk');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/written through its actions/));
        expect(sdk.create).not.toHaveBeenCalled();
    });

    it('the same composed provider on an UNGOVERNED verb still writes — the control', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalogGoverning('update')}>
                <EntityFormProvider entity="tasks" mode="create">
                    <DefaultFormLayout />
                </EntityFormProvider>
            </RenderEnv>,
        );

        await user.type(await screen.findByLabelText(/Title/), 'Buy milk');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
    });
});
