// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityForm, serverViolation, type ServerErrorMapper } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

describe('<EntityForm onServerError override> (FR-E06, SC-006)', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('routes errors through the consumer-supplied mapper', async () => {
        sdk.create.mockRejectedValueOnce(new Error('my-app-error: title invalid'));

        const customMapper: ServerErrorMapper = vi.fn((err) => {
            const msg = err instanceof Error ? err.message : String(err);
            // Custom heuristic: parse "my-app-error: <field> invalid"
            const m = /^my-app-error:\s*(\w+)\s+invalid$/.exec(msg);
            if (m) return { field: m[1], message: `Custom: ${m[1]} is invalid` };
            return { message: msg };
        });

        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" onServerError={customMapper} />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(customMapper).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.getByText('Custom: title is invalid')).toBeInTheDocument());
        // The mapper redirected the error to the title field.
        expect(screen.getByLabelText(/Title/)).toHaveAttribute('aria-invalid', 'true');
    });

    // A server refusal named by RULE is an encoded issue. On a field it is worded by the
    // field; for a field the form does not show, it lands in the alert, which rendered the
    // encoded string verbatim until the provider worded it there too.
    it('words a rule-named refusal in the alert when its field is not in the form', async () => {
        sdk.create.mockRejectedValueOnce(new Error('refused'));
        const mapper: ServerErrorMapper = () => serverViolation('not_a_field_of_tasks', 'unique');

        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" onServerError={mapper} />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(screen.getByText('This value is already in use')).toBeInTheDocument());
    });

    it('words a rule-named refusal on its field', async () => {
        sdk.create.mockRejectedValueOnce(new Error('refused'));
        const mapper: ServerErrorMapper = () => serverViolation('title', 'unique');

        const user = userEvent.setup();
        render(
            <RenderEnv>
                <EntityForm entity="tasks" mode="create" onServerError={mapper} />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(screen.getByText('This value is already in use')).toBeInTheDocument());
        expect(screen.getByLabelText(/Title/)).toHaveAttribute('aria-invalid', 'true');
    });
});
