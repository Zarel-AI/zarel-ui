// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryClient } from '@tanstack/react-query';
import { EntityForm } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeQueryClient,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityForm> cache invalidation + onSuccess timing (FR-A09, SC-010)', () => {
    let sdk: MockSdk;
    let client: QueryClient;
    let invalidateSpy: ReturnType<typeof vi.spyOn>;
    let setQueryDataSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        sdk = installMockSdk();
        client = makeQueryClient();
        invalidateSpy = vi.spyOn(client, 'invalidateQueries');
        setQueryDataSpy = vi.spyOn(client, 'setQueryData');
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('invalidates [records, entity] on create success; onSuccess fires after invalidate call', async () => {
        const onSuccess = vi.fn();
        const user = userEvent.setup();
        render(
            <RenderEnv client={client}>
                <EntityForm entity="tasks" mode="create" onSuccess={onSuccess} />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Buy milk');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));

        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['records', 'tasks'] });
        // Ordering: invalidate is called BEFORE onSuccess is invoked. Check call
        // order via timestamp on the spies.
        const invalidateCallIndex = invalidateSpy.mock.invocationCallOrder[0];
        const onSuccessCallIndex = onSuccess.mock.invocationCallOrder[0];
        expect(invalidateCallIndex).toBeLessThan(onSuccessCallIndex);
    });

    it('invalidates AND setQueryData on update success', async () => {
        sdk.get.mockResolvedValueOnce({ id: 42, title: 'Original', due_date: undefined, priority: undefined });
        sdk.update.mockResolvedValueOnce({ id: 42, title: 'Updated', due_date: undefined, priority: undefined });

        const user = userEvent.setup();
        render(
            <RenderEnv client={client}>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );

        await waitFor(() => {
            expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('Original');
        });

        const titleInput = screen.getByLabelText(/Title/);
        await user.clear(titleInput);
        await user.type(titleInput, 'Updated');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.update).toHaveBeenCalledTimes(1));

        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['records', 'tasks'] });
        expect(setQueryDataSpy).toHaveBeenCalledWith(
            ['records', 'tasks', 42],
            { id: 42, title: 'Updated', due_date: undefined, priority: undefined },
        );
    });
});
