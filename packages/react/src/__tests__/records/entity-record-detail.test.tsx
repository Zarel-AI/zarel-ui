// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { EntityRecordDetail } from '../../index.js';
import type { RecordsFetcher } from '../../records/records-fetcher.js';
import {
    RenderEnv,
    buildCatalog,
    installMockSdk,
    uninstallMockSdk,
    type MockSdk,
} from '../forms/test-helpers.js';

const FIVE_TYPE_FIELDS: FieldToolDefinition[] = [
    { name: 'title', type: 'string', required: false, label: 'Title' },
    { name: 'qty', type: 'number', required: false, label: 'Qty' },
    { name: 'completed', type: 'boolean', required: false, label: 'Completed' },
    { name: 'priority', type: 'enum', required: false, label: 'Priority', options: ['low', 'high'] },
    { name: 'due_date', type: 'date', required: false, label: 'Due date' },
];

describe('<EntityRecordDetail> (US3, FR-K03, SC-011)', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk({
            get: vi.fn<RecordsFetcher['get']>(async (_e, id) => ({
                id: Number(id),
                title: 'Buy milk',
                qty: 3,
                completed: false,
                priority: 'high',
                due_date: '2026-05-10T00:00:00Z',
            })),
        });
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders a <dl> row per non-hidden field with M1 FieldDisplay formatting', async () => {
        render(
            <RenderEnv catalog={buildCatalog([...FIVE_TYPE_FIELDS])}>
                <EntityRecordDetail entity="tasks" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect(sdk.get).toHaveBeenCalledTimes(1));

        // Title <dt>/<dd> pair.
        expect(await screen.findByText('Title')).toBeInTheDocument();
        expect(screen.getByText('Buy milk')).toBeInTheDocument();
        // Boolean → 'No' (M1 formatting).
        expect(screen.getByText('No')).toBeInTheDocument();
        // Enum prints the option string.
        expect(screen.getByText('high')).toBeInTheDocument();
    });

    it('honours hiddenFields', async () => {
        render(
            <RenderEnv catalog={buildCatalog([...FIVE_TYPE_FIELDS])}>
                <EntityRecordDetail entity="tasks" recordId={42} hiddenFields={['priority']} />
            </RenderEnv>,
        );
        await waitFor(() => expect(sdk.get).toHaveBeenCalledTimes(1));
        // Title still rendered.
        expect(await screen.findByText('Title')).toBeInTheDocument();
        // Priority NOT rendered.
        expect(screen.queryByText('Priority')).not.toBeInTheDocument();
        expect(screen.queryByText('high')).not.toBeInTheDocument();
    });

    it('shows skeleton with aria-busy while loading', () => {
        let resolveGet!: () => void;
        sdk.get.mockImplementationOnce(async () => {
            await new Promise<void>((r) => { resolveGet = r; });
            return { id: 1 };
        });

        const { container } = render(
            <RenderEnv catalog={buildCatalog([...FIVE_TYPE_FIELDS])}>
                <EntityRecordDetail entity="tasks" recordId={1} />
            </RenderEnv>,
        );
        const busy = container.querySelector('[aria-busy="true"]');
        expect(busy).toBeInTheDocument();
        // Cleanup the pending promise.
        resolveGet!();
    });

    it('shows inline alert when SDK get rejects', async () => {
        sdk.get.mockRejectedValueOnce(new Error('Boom'));
        render(
            <RenderEnv catalog={buildCatalog([...FIVE_TYPE_FIELDS])}>
                <EntityRecordDetail entity="tasks" recordId={1} />
            </RenderEnv>,
        );
        await waitFor(() => {
            const alert = screen.getByRole('alert');
            expect(alert.textContent).toBe('Boom');
        });
    });

    it('shows inline alert when entity not in catalog', async () => {
        render(
            <RenderEnv entity="ghost" catalog={buildCatalog([...FIVE_TYPE_FIELDS])}>
                <EntityRecordDetail entity="ghost" recordId={1} />
            </RenderEnv>,
        );
        await waitFor(() => {
            const alert = screen.getByRole('alert');
            expect(alert.textContent).toMatch(/not in user catalog/i);
        });
    });
});
