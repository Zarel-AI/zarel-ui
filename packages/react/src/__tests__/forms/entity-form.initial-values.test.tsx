// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

describe('<EntityForm initialValues>', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('seeds create form with initialValues (no auto-fetch)', async () => {
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" initialValues={{ title: 'Prefilled' }} />
            </RenderEnv>,
        );
        await waitFor(() => {
            expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('Prefilled');
        });
        expect(sdk.get).not.toHaveBeenCalled();
    });

    it('skips auto-fetch in update mode when initialValues supplied', async () => {
        render(
            <RenderEnv>
                <EntityForm
                    entity="tasks"
                    mode="update"
                    recordId={42}
                    initialValues={{ title: 'BYO data', priority: 'high' }}
                />
            </RenderEnv>,
        );
        await waitFor(() => {
            expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('BYO data');
        });
        expect(sdk.get).not.toHaveBeenCalled();
    });

    it('form is NOT dirty until user edits something with initialValues seeded', async () => {
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" initialValues={{ title: 'X' }} />
            </RenderEnv>,
        );
        await waitFor(() => {
            expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('X');
        });
        // Submit button is disabled until isDirty.
        expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();

        const user = userEvent.setup();
        const input = screen.getByLabelText(/Title/);
        await user.type(input, 'Y');
        await waitFor(() => expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled());
    });
});
