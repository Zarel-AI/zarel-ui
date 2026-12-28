// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A half-filled `address` or `geolocation` is held on its FIELD, and never submitted.
//
// Both inputs emit a partial object on purpose — `AddressInput` drops an emptied part and
// `GeolocationInput` contributes no key for a box without a number — so the write boundary would name
// the missing part. Before the form's own validator knew the shape, that naming arrived as a
// server-error banner after the round trip; now it is the field's error and `submitFn` never runs.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition, RecordResponse } from '@zarel-ai/sdk';
import { EntityForm } from '../../index.js';
import type { SubmitFn } from '../../index.js';
import { RenderEnv, TASKS_FIELDS, buildCatalog, installMockSdk, uninstallMockSdk } from './test-helpers.js';

const FIELDS: FieldToolDefinition[] = [
    ...TASKS_FIELDS,
    { name: 'site', type: 'address', required: true, label: 'Site' } as FieldToolDefinition,
    { name: 'spot', type: 'geolocation', required: true, label: 'Spot' } as FieldToolDefinition,
];

describe('<EntityForm mode="create"> with a half-filled composite field', () => {
    beforeEach(() => { installMockSdk(); });
    afterEach(() => { uninstallMockSdk(); vi.restoreAllMocks(); });

    const fill = async (parts: Partial<Record<'Street' | 'City' | 'Country' | 'Latitude' | 'Longitude', string>>): Promise<ReturnType<typeof vi.fn<SubmitFn>>> => {
        const submitFn = vi.fn<SubmitFn>(async () => ({ success: true, data: { id: 1 } } as RecordResponse));
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={buildCatalog(FIELDS)}>
                <EntityForm entity="tasks" mode="create" submitFn={submitFn} />
            </RenderEnv>,
        );
        await user.type(screen.getByLabelText(/Title/), 'Survey');
        for (const [label, text] of Object.entries(parts)) {
            await user.type(screen.getByLabelText(label), text);
        }
        await user.click(screen.getByRole('button', { name: /save/i }));
        return submitFn;
    };

    it('an address with only City reports its first missing part on the field, and does not submit', async () => {
        const submitFn = await fill({ City: 'NYC', Latitude: '40.7', Longitude: '-74' });
        // The FIRST missing part: the form renders one message per field (`criteriaMode:
        // 'firstError'`), so the country is named once the street is filled. Every part is still on
        // the schema's issues for a host that reads them all (validation/composite-shape-validators).
        expect(await screen.findByText('Enter the street')).toBeTruthy();
        expect(submitFn).not.toHaveBeenCalled();
    });

    it('a point with only Latitude reports the longitude on the field, and does not submit', async () => {
        const submitFn = await fill({ Street: '1 Main St', City: 'NYC', Country: 'US', Latitude: '40.7' });
        expect(await screen.findByText('Enter the longitude as a number')).toBeTruthy();
        expect(submitFn).not.toHaveBeenCalled();
    });

    it('moving between the boxes of one address shows nothing until focus leaves the field', async () => {
        // A composite input moves focus between its own boxes, and touching the field there
        // validated a half-typed value: "Enter the city" appeared under the box the person was
        // tabbing INTO.
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={buildCatalog(FIELDS)}>
                <EntityForm entity="tasks" mode="create" submitFn={vi.fn<SubmitFn>()} />
            </RenderEnv>,
        );
        await user.type(screen.getByLabelText('Street'), '1 Main St');
        await user.click(screen.getByLabelText('City'));
        expect(screen.queryByText('Enter the city')).toBeNull();
        // CONTROL: leaving the field does touch it, so the timing still works at all.
        await user.click(screen.getByLabelText(/Title/));
        expect(await screen.findByText('Enter the city')).toBeTruthy();
    });

    it('a reference\'s Clear button, which takes focus inside the field and unmounts, still touches it', async () => {
        // The guard is scoped to one composite input's `role="group"`. Scoped to the whole field
        // wrapper, the blur into Clear was skipped, Clear then unmounted with focus on it, and no
        // later blur ever touched the field — so its Required error stopped appearing.
        const owner = { name: 'owner', type: 'reference', references: 'users', display_field: 'name', required: true, label: 'Owner' } as FieldToolDefinition;
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={buildCatalog([...TASKS_FIELDS, owner])}>
                <EntityForm entity="tasks" mode="update" initialValues={{ title: 'Survey', owner: 5 }} submitFn={vi.fn<SubmitFn>()} />
            </RenderEnv>,
        );
        await user.click(screen.getByLabelText(/Owner/));
        await user.click(await screen.findByRole('button', { name: 'Clear selection' }));
        expect(await screen.findByText('Required')).toBeTruthy();
    });

    it('CONTROL: both filled in full submits the declared shapes', async () => {
        const submitFn = await fill({ Street: '1 Main St', City: 'NYC', Country: 'US', Latitude: '40.7', Longitude: '-74' });
        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        expect(submitFn.mock.calls[0]![0].payload).toMatchObject({
            site: { street: '1 Main St', city: 'NYC', country: 'US' },
            spot: { latitude: 40.7, longitude: -74 },
        });
    });
});
