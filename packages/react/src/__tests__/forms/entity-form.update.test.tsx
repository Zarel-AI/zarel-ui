// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm } from '../../index.js';
import type { RecordsFetcher } from '../../records/records-fetcher.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

describe('<EntityForm mode="update">', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk({
            get: vi.fn<RecordsFetcher['get']>(async (_e, id) => ({
                id: Number(id), title: 'Original', due_date: undefined, priority: 'medium',
            })),
        });
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('auto-fetches via records.get and resets RHF to loaded values', async () => {
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );

        await waitFor(() => expect(sdk.get).toHaveBeenCalledTimes(1));
        expect(sdk.get).toHaveBeenCalledWith('tasks', 42);
        // After load, the title input shows the fetched value.
        await waitFor(() => {
            expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('Original');
        });
    });

    it('PATCHes only dirty fields on submit (FR-A08, SC-002)', async () => {
        const onSuccess = vi.fn();
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="update" recordId={42} onSuccess={onSuccess} />
            </RenderEnv>,
        );

        await waitFor(() => {
            expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('Original');
        });

        // Edit ONLY title.
        const titleInput = screen.getByLabelText(/Title/);
        await user.clear(titleInput);
        await user.type(titleInput, 'Updated');

        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.update).toHaveBeenCalledTimes(1));
        expect(sdk.update).toHaveBeenCalledWith('tasks', 42, { title: 'Updated' });
        // Priority and due_date NOT in the patch.
        const patch = sdk.update.mock.calls[0][2] as Record<string, unknown>;
        expect(Object.keys(patch)).toEqual(['title']);

        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    });

    it('disables submit until at least one field is dirty', async () => {
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => {
            expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('Original');
        });
        expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
    });
});
