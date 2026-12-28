// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

describe('<EntityForm readOnlyFields>', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('disables fields listed in readOnlyFields and excludes them from create payload', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" readOnlyFields={['priority']} />
            </RenderEnv>,
        );

        // Priority renders as a Select (Radix combobox).
        const priorityCombobox = screen.getByRole('combobox');
        expect(priorityCombobox).toBeDisabled();

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
        const payload = sdk.create.mock.calls[0][1] as Record<string, unknown>;
        // FR-G02: readOnlyFields must be excluded from the submit payload in
        // both create and update modes (cannot become dirty in update; in
        // create, composeCreatePayload skips them explicitly).
        expect(payload.title).toBe('Hello');
        expect(payload).not.toHaveProperty('priority');
    });
});
