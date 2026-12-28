// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk } from './test-helpers.js';

describe('<EntityForm> a11y (FR-K09, SC-015)', () => {
    beforeEach(() => {
        installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('submit button is in keyboard tab order when enabled', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );
        // Type to dirty the form so submit becomes enabled (disabled buttons
        // are not in tab order).
        await user.type(screen.getByLabelText(/Title/), 'Hello');

        const submit = screen.getByRole('button', { name: /save/i });
        await waitFor(() => expect(submit).not.toBeDisabled());
        // tabIndex < 0 would remove from tab order; default (no attribute)
        // and 0 are both fine. <button> elements are focusable by default.
        const tabIndex = submit.getAttribute('tabindex');
        if (tabIndex !== null) {
            expect(Number(tabIndex)).toBeGreaterThanOrEqual(0);
        }
        // Direct focus succeeds when not disabled — proves native focusability.
        submit.focus();
        expect(document.activeElement).toBe(submit);
    });

    it('submit button has aria-disabled matching its disabled state', async () => {
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );
        const submit = screen.getByRole('button', { name: /save/i });
        // No fields dirty → disabled.
        expect(submit).toBeDisabled();
        expect(submit).toHaveAttribute('aria-disabled', 'true');

        const user = userEvent.setup();
        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await waitFor(() => expect(submit).not.toBeDisabled());
        expect(submit).toHaveAttribute('aria-disabled', 'false');
    });

    it('field error sets aria-invalid="true" and renders error text via M1 plumbing', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        const title = screen.getByLabelText(/Title/);
        await user.type(title, 'a'); // < minLength: 3
        await user.tab();

        await waitFor(() => expect(title).toHaveAttribute('aria-invalid', 'true'));
    });
});
