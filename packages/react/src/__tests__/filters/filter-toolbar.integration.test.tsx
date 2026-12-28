// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
    type MockSdk,
} from '../list/test-helpers.js';

describe('Filter toolbar integration with <EntityTable> (US3)', () => {
    let sdk: MockSdk;
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders + Add filter button + chips for active filters', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        // Add filter button is always present.
        expect(screen.getByTestId('filter-add-button')).toBeInTheDocument();
        // Active chip for `priority`.
        expect(screen.getByTestId('filter-chip-priority')).toBeInTheDocument();
    });

    it('removing a chip clears the filter and triggers refetch', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const callsBefore = sdk.list.mock.calls.length;
        const removeBtn = screen.getByTestId('filter-chip-remove-priority');
        await userEvent.setup().click(removeBtn);
        await waitFor(() => expect(sdk.list.mock.calls.length).toBeGreaterThan(callsBefore));
        const lastCall = sdk.list.mock.calls.at(-1);
        expect(lastCall?.[1]?.filters).toBeUndefined();
    });

    it('chip body click opens popover (sets it visible)', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const chipBody = screen.getByTestId('filter-chip-body-priority');
        await userEvent.setup().click(chipBody);
        // The popover dialog should be visible.
        expect(screen.getByRole('dialog', { name: /Add filter/i })).toBeInTheDocument();
    });
});
