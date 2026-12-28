// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Every removal from a list may now answer `409 confirmation_required`, so the generic update
 * form has to be able to finish one: it shows every prompt and re-sends the identical patch with the
 * token. Declining writes nothing and leaves the form as it was.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZarelAPIError } from '@zarel-ai/sdk';
import { EntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

const CHALLENGE = {
    guards: [{ name: '_removal_from_items', prompt: 'Please confirm removing from \'tasks.items\'.' }],
    token: 'zct1.a.b',
    expires_at: '2026-11-05T12:00:00.000Z',
};
const paused = (): ZarelAPIError => new ZarelAPIError(409, 'conflict', 'confirmation_required', 'this write requires confirmation', undefined, undefined, undefined, CHALLENGE as never);

describe('an update a confirm guard paused', () => {
    let sdk: MockSdk;
    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => uninstallMockSdk());

    const saved = async (): Promise<{ readonly user: ReturnType<typeof userEvent.setup>; readonly onSuccess: ReturnType<typeof vi.fn> }> => {
        const user = userEvent.setup();
        const onSuccess = vi.fn();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="update" recordId={42} initialValues={{ title: 'old' }} onSuccess={onSuccess} />
            </RenderEnv>,
        );
        const title = await screen.findByLabelText(/title/i);
        await user.clear(title);
        await user.type(title, 'new');
        await user.click(screen.getByRole('button', { name: /save|update/i }));
        await screen.findByTestId('action-confirm-guard-_removal_from_items');
        return { user, onSuccess };
    };

    it('shows the prompt, and confirming re-sends the identical patch with the token', async () => {
        vi.mocked(sdk.update).mockRejectedValueOnce(paused()).mockResolvedValueOnce({ success: true, data: { id: 42 } } as never);
        const { user, onSuccess } = await saved();
        expect(onSuccess).not.toHaveBeenCalled();
        expect(screen.getByText(CHALLENGE.guards[0]?.prompt ?? '')).toBeInTheDocument();

        await user.click(screen.getByTestId('action-confirm-submit'));

        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        const [first, second] = vi.mocked(sdk.update).mock.calls;
        expect(first?.slice(0, 3)).toEqual(second?.slice(0, 3));
        expect(second?.[3]).toEqual({ confirmationToken: CHALLENGE.token });
    });

    it('declining sends nothing more', async () => {
        vi.mocked(sdk.update).mockRejectedValueOnce(paused());
        const { user, onSuccess } = await saved();
        await user.click(screen.getByRole('button', { name: /cancel/i }));
        await waitFor(() => expect(screen.queryByTestId('action-confirm-submit')).toBeNull());
        expect(sdk.update).toHaveBeenCalledTimes(1);
        expect(onSuccess).not.toHaveBeenCalled();
    });
});
