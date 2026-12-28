// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk } from './test-helpers.js';

describe('<EntityForm validationMode>', () => {
    beforeEach(() => {
        installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('validationMode="onSubmit" defers validation until submit click', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" validationMode="onSubmit" />
            </RenderEnv>,
        );

        const title = screen.getByLabelText(/Title/);
        await user.type(title, 'a'); // < minLength: 3
        await user.tab(); // blur

        // Under 'onSubmit' the error should NOT render yet.
        expect(screen.queryByText(/at least/i)).not.toBeInTheDocument();
    });

    it('default mode (onTouched) validates on blur after touch', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        const title = screen.getByLabelText(/Title/);
        await user.type(title, 'a');
        await user.tab();

        // 'onTouched' validates onBlur on first interaction.
        await waitFor(() => {
            expect(title).toHaveAttribute('aria-invalid', 'true');
        });
    });
});
