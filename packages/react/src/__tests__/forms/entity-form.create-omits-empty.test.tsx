// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A create form sends what the person gave, and nothing for an optional field they left empty.
//
// The form's own validator already reads `''` as "no value" (its required check); the create payload
// then sent that `''` as if it were one, and the write boundary judged it against the field's rules —
// so a tenant whose `users` entity carries an optional `email` (format) or `document_id` (pattern)
// could not create anyone from a form that left them blank (measured on the Dashboard's invite).
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RecordResponse } from '@zarel-ai/sdk';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { EntityForm } from '../../index.js';
import type { SubmitFn } from '../../index.js';
import { RenderEnv, TASKS_FIELDS, buildCatalog, installMockSdk, uninstallMockSdk } from './test-helpers.js';

const WITH_CONTACT: FieldToolDefinition[] = [
    ...TASKS_FIELDS,
    { name: 'contact', type: 'string', required: false, label: 'Contact' } as FieldToolDefinition,
];

describe('<EntityForm mode="create"> sends nothing for an empty optional field', () => {
    beforeEach(() => { installMockSdk(); });
    afterEach(() => { uninstallMockSdk(); vi.restoreAllMocks(); });

    const submitted = async (typeContact: string | null): Promise<Record<string, unknown>> => {
        const submitFn = vi.fn<SubmitFn>(async () => ({ success: true, data: { id: 1 } } as RecordResponse));
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={buildCatalog(WITH_CONTACT)}>
                <EntityForm entity="tasks" mode="create" submitFn={submitFn} />
            </RenderEnv>,
        );
        await user.type(screen.getByLabelText(/Title/), 'Buy milk');
        if (typeContact !== null) {
            await user.type(screen.getByLabelText(/Contact/), typeContact);
            if (typeContact === 'x') await user.clear(screen.getByLabelText(/Contact/));
        }
        await user.click(screen.getByRole('button', { name: /save/i }));
        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        return submitFn.mock.calls[0]![0].payload;
    };

    it('an optional field never touched is not in the payload', async () => {
        const payload = await submitted(null);
        expect(payload).toMatchObject({ title: 'Buy milk' });
        expect(payload).not.toHaveProperty('contact');
    });

    it('an optional field typed and then cleared is not in the payload either', async () => {
        expect(await submitted('x')).not.toHaveProperty('contact');
    });

    it('CONTROL: a value the person typed is sent', async () => {
        expect(await submitted('ana@example.com')).toMatchObject({ title: 'Buy milk', contact: 'ana@example.com' });
    });
});
