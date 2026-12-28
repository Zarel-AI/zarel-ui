// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { EntityForm } from '../../index.js';
import {
    RenderEnv,
    buildCatalog,
    installMockSdk,
    uninstallMockSdk,
    type MockSdk,
} from './test-helpers.js';

const COMPUTE_FIELDS: FieldToolDefinition[] = [
    { name: 'title', type: 'string', required: true, label: 'Title' },
    {
        name: 'computed_total',
        type: 'number',
        required: false,
        label: 'Total',
        compute: { strategy: 'write', expression: 'price * qty', cache: false },
    },
];

describe('<EntityForm> compute invariant (FR-G04, SC-008)', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('compute field is forced read-only regardless of readOnlyFields prop', async () => {
        render(
            <RenderEnv catalog={buildCatalog(COMPUTE_FIELDS)}>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );
        // The compute field's input is disabled.
        const computedInput = screen.getByLabelText(/Total/);
        expect(computedInput).toBeDisabled();
    });

    it('compute field is excluded from create payload', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={buildCatalog(COMPUTE_FIELDS)}>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );

        await user.type(screen.getByLabelText(/Title/), 'Hello');
        await user.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
        const payload = sdk.create.mock.calls[0][1] as Record<string, unknown>;
        expect(payload).toHaveProperty('title');
        expect(payload).not.toHaveProperty('computed_total');
    });
});
