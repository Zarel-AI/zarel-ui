// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityFormProvider, EntityFormField, useEntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

function CustomLayout({ onSuccess }: { onSuccess: () => void }): React.JSX.Element {
    const form = useEntityForm();
    return (
        <div>
            <div data-testid="left-col">
                <EntityFormField name="title" />
            </div>
            <div data-testid="right-col">
                <EntityFormField name="due_date" />
                <EntityFormField name="priority" />
            </div>
            <button
                type="button"
                onClick={() => {
                    void form.submit().then(() => {
                        if (form.formState.isSubmitSuccessful) onSuccess();
                    });
                }}
                data-testid="custom-submit"
            >
                Custom Save
            </button>
        </div>
    );
}

describe('Compound API (US2 SC-003)', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders custom layout and submits via the same SDK + invalidation pipeline', async () => {
        const onSuccess = vi.fn();
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="create" onSuccess={onSuccess}>
                    <CustomLayout onSuccess={() => undefined} />
                </EntityFormProvider>
            </RenderEnv>,
        );

        // Both columns are rendered.
        expect(screen.getByTestId('left-col')).toBeInTheDocument();
        expect(screen.getByTestId('right-col')).toBeInTheDocument();

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByTestId('custom-submit'));

        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
        expect(sdk.create).toHaveBeenCalledWith('tasks', expect.objectContaining({ title: 'Hello' }));
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    });

    it('useEntityForm().isLoadingInitial flips during update auto-fetch', async () => {
        let resolveGet!: () => void;
        sdk.get.mockImplementationOnce(async (_e: string, id: string | number) => {
            await new Promise<void>((r) => { resolveGet = r; });
            return { id: Number(id), title: 'Original' };
        });

        function LoadingProbe(): React.JSX.Element {
            const form = useEntityForm();
            return <span data-testid="loading">{form.isLoadingInitial ? 'yes' : 'no'}</span>;
        }

        render(
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="update" recordId={99}>
                    <LoadingProbe />
                </EntityFormProvider>
            </RenderEnv>,
        );

        expect(screen.getByTestId('loading').textContent).toBe('yes');
        resolveGet!();
        await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('no'));
    });
});
