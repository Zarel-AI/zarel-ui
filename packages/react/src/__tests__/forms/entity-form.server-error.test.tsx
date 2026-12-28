// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZarelAPIError } from '@zarel-ai/sdk';
import { EntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

describe('<EntityForm> server-error mapping (FR-A10, FR-E06, FR-E07, SC-005)', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('maps validation_error+field via setError so the field shows the message', async () => {
        sdk.create.mockRejectedValueOnce(
            new ZarelAPIError(400, 'invalid_request', 'validation_error', 'Title too short', 'req-x', 'title'),
        );
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(screen.getByText('Title too short')).toBeInTheDocument());
        const titleInput = screen.getByLabelText(/Title/);
        expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    });

    it('falls back to top-of-form alert when error has no field', async () => {
        sdk.create.mockRejectedValueOnce(
            new ZarelAPIError(403, 'authorization_error', 'insufficient_permissions', 'Not allowed', 'req-y'),
        );
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => {
            const alerts = screen.getAllByRole('alert');
            const banner = alerts.find((a) => a.textContent?.includes('Not allowed'));
            expect(banner).toBeDefined();
        });
        // Title field is NOT marked invalid.
        expect(screen.getByLabelText(/Title/)).not.toHaveAttribute('aria-invalid', 'true');
    });

    it('clears the field-level server error when the user touches the field again (FR-E07)', async () => {
        sdk.create.mockRejectedValueOnce(
            new ZarelAPIError(400, 'invalid_request', 'validation_error', 'Title rejected', 'req-x', 'title'),
        );
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(screen.getByText('Title rejected')).toBeInTheDocument());

        // RHF clears `type: 'server'` errors on next change interaction.
        await user.type(screen.getByLabelText(/Title/), '!');
        await waitFor(() => expect(screen.queryByText('Title rejected')).not.toBeInTheDocument());
    });

    it('falls back to top-of-form alert when server returns a field that is hidden', async () => {
        sdk.create.mockRejectedValueOnce(
            new ZarelAPIError(400, 'invalid_request', 'validation_error', 'Priority bad', 'req-z', 'priority'),
        );
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" hiddenFields={['priority']} />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => {
            const alerts = screen.getAllByRole('alert');
            const banner = alerts.find((a) => a.textContent?.includes('Priority bad'));
            expect(banner).toBeDefined();
        });
    });
});
