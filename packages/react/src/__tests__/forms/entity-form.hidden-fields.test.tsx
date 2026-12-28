// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, buildCatalog, TASKS_FIELDS, type MockSdk } from './test-helpers.js';

describe('<EntityForm hiddenFields>', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('omits hidden fields from DOM and from submit payload', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" hiddenFields={['priority', 'due_date']} />
            </RenderEnv>,
        );

        // Hidden fields not in DOM.
        expect(screen.queryByText(/Priority/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/Due date/i)).not.toBeInTheDocument();
        // Visible fields still present.
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
        const payload = sdk.create.mock.calls[0][1] as Record<string, unknown>;
        expect(Object.keys(payload)).toEqual(['title']);
    });

    // Spec 20260713-rework-website-create — a create form that hides a
    // REQUIRED field must still submit. The create payload deliberately
    // excludes hidden fields (the server derives them), so the create-mode
    // resolver must not demand values the form can neither collect nor send —
    // otherwise handleSubmit silently no-ops on errors attached to fields
    // that are not in the DOM (the website Create-App form shipped exactly
    // this: every catalog field except display_name hidden, several required).
    it('submits when a REQUIRED field is hidden (server-derived) — no silent no-op', async () => {
        const user = userEvent.setup();
        const catalog = buildCatalog([
            ...TASKS_FIELDS,
            { name: 'owner_key', type: 'string', required: true, label: 'Owner key' },
        ]);
        render(
            <RenderEnv catalog={catalog}>
                <EntityForm entity="tasks" mode="create" hiddenFields={['owner_key']} />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
        const payload = sdk.create.mock.calls[0][1] as Record<string, unknown>;
        expect(payload).not.toHaveProperty('owner_key');
        expect(payload.title).toBe('Hello');
    });

    it('still validates the RENDERED required fields in create mode', async () => {
        const user = userEvent.setup();
        const catalog = buildCatalog([
            ...TASKS_FIELDS,
            { name: 'owner_key', type: 'string', required: true, label: 'Owner key' },
        ]);
        render(
            <RenderEnv catalog={catalog}>
                <EntityForm entity="tasks" mode="create" hiddenFields={['owner_key']} />
            </RenderEnv>,
        );

        // Title (rendered, required) left empty → validation blocks the submit.
        // Settle window: the submit path is async — an immediate negative
        // assert would pass vacuously before a (wrong) mutation could fire.
        await user.click(screen.getByRole('button', { name: /save/i }));
        await new Promise((r) => setTimeout(r, 300));
        expect(sdk.create).not.toHaveBeenCalled();
    });
});
