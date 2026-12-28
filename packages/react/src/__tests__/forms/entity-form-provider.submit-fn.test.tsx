// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-037 / ADR-0094: tests the optional `submitFn` extension point on
// <EntityFormProvider>. When supplied, the form invokes submitFn instead of
// the default useCreateRecord / useUpdateRecord SDK hooks.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RecordResponse } from '@zarel-ai/sdk';
import { EntityForm } from '../../index.js';
import type { SubmitFn, SubmitFnContext } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityFormProvider submitFn> (spec-037 / ADR-0094)', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('success: invokes submitFn with the expected ctx and does NOT call the SDK', async () => {
        const onSuccess = vi.fn();
        const submitFn = vi.fn<SubmitFn>(async () => ({
            success: true,
            data: { id: 42, title: 'Buy milk' },
        } as RecordResponse));
        const user = userEvent.setup();

        render(
            <RenderEnv>
                <EntityForm
                    entity="tasks"
                    mode="create"
                    submitFn={submitFn}
                    onSuccess={onSuccess}
                />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Buy milk');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        const ctx: SubmitFnContext = submitFn.mock.calls[0][0];
        expect(ctx.entity).toBe('tasks');
        expect(ctx.mode).toBe('create');
        expect(ctx.recordId).toBeUndefined();
        expect(ctx.payload).toMatchObject({ title: 'Buy milk' });

        // Default SDK path MUST NOT have fired.
        expect(sdk.create).not.toHaveBeenCalled();
        expect(sdk.update).not.toHaveBeenCalled();

        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        expect(onSuccess.mock.calls[0][0]).toEqual({
            success: true,
            data: { id: 42, title: 'Buy milk' },
        });
    });

    it('error: rejection from submitFn surfaces via onError and form-level alert', async () => {
        const onError = vi.fn();
        const onSuccess = vi.fn();
        const submitFn = vi.fn<SubmitFn>(async () => {
            throw new Error('server said no');
        });
        const user = userEvent.setup();

        render(
            <RenderEnv>
                <EntityForm
                    entity="tasks"
                    mode="create"
                    submitFn={submitFn}
                    onSuccess={onSuccess}
                    onError={onError}
                />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Buy milk');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
        expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
        expect(onSuccess).not.toHaveBeenCalled();
        // The default server-error mapper renders the form-level alert when
        // the error has no `field` annotation.
        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toMatch(/server said no/i);
    });

    it('update no-op short-circuit: when mode=update with no dirty fields, submitFn is NOT called', async () => {
        const submitFn = vi.fn<SubmitFn>(async () => ({
            success: true,
            data: { id: 1 },
        } as RecordResponse));
        const onSuccess = vi.fn();
        const user = userEvent.setup();

        render(
            <RenderEnv>
                <EntityForm
                    entity="tasks"
                    mode="update"
                    recordId={1}
                    initialValues={{ title: 'Existing', due_date: undefined, priority: undefined }}
                    submitFn={submitFn}
                    onSuccess={onSuccess}
                />
            </RenderEnv>,
        );

        // Submit without touching any field — dirtyFields is empty.
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Give the form a tick to settle and confirm neither path fired.
        await new Promise((r) => setTimeout(r, 50));
        expect(submitFn).not.toHaveBeenCalled();
        expect(sdk.update).not.toHaveBeenCalled();
        expect(onSuccess).not.toHaveBeenCalled();
    });
});
