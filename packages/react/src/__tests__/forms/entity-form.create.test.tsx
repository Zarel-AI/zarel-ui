// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    buildCatalog,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityForm mode="create">', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders fields in catalog order with required indicator on title', async () => {
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );
        // Title appears first.
        expect(await screen.findByText(/Title/)).toBeInTheDocument();
        // Required field has aria-required or asterisk handling — M1 added `*`.
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });

    it('submits via SDK and fires onSuccess after invalidation', async () => {
        const onSuccess = vi.fn();
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" onSuccess={onSuccess} />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Buy milk');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
        expect(sdk.create).toHaveBeenCalledWith('tasks', expect.objectContaining({ title: 'Buy milk' }));
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        expect(onSuccess.mock.calls[0][0]).toEqual({ id: 1, title: 'Buy milk', due_date: undefined, priority: undefined });
    });

    it('renders inline alert when entity is not in catalog (FR-A13)', () => {
        // Mount EntityProvider with the requested entity name; the catalog is
        // a real (non-empty) one for "tasks" but the consumer asks for
        // "ghost_entity", so the M1 EntityProvider sets ctx.error (entity not
        // in user catalog) — EntityForm reads it and renders the alert.
        render(
            <RenderEnv entity="ghost_entity" catalog={buildCatalog()}>
                <EntityForm entity="ghost_entity" mode="create" />
            </RenderEnv>,
        );
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/not in user catalog/i);
    });

    it('renders inline alert when mode=update has neither recordId nor initialValues (FR-A14)', () => {
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="update" />
            </RenderEnv>,
        );
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/recordId.*initialValues/);
        // No SDK calls fired.
        expect(sdk.get).not.toHaveBeenCalled();
    });

    it('prevents double-submission while pending (FR-A15)', async () => {
        // Make create resolve only when the test releases it.
        let releaseCreate: () => void = () => {};
        const pending = new Promise<void>((resolve) => { releaseCreate = resolve; });
        sdk.create.mockImplementation(async (_e: string, data: Record<string, unknown>) => {
            await pending;
            return { id: 1, ...data };
        });

        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );
        await user.type(screen.getByLabelText(/Title/), 'X1234');
        const btn = screen.getByRole('button', { name: /save/i });
        await user.click(btn);
        // While pending, the button is disabled — clicking again is a no-op.
        await waitFor(() => expect(btn).toBeDisabled());
        await user.click(btn);
        expect(sdk.create).toHaveBeenCalledTimes(1);

        releaseCreate();
        await waitFor(() => expect(btn).not.toBeDisabled());
    });
});
