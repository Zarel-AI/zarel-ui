// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeListMock,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityTable> empty states (US1)', () => {
    let sdk: MockSdk;

    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('shows "No records." in the body when total=0 and no filters are active', async () => {
        sdk = installMockSdk({ list: makeListMock([], 0) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        // Wait for the pagination "No records" text to appear (proxy for fetch
        // completed). Two matches: pagination footer + empty body.
        await screen.findAllByText(/No records/);
        // No "Clear filters" button without active filters.
        expect(screen.queryByRole('button', { name: /clear filters/i })).toBeNull();
        // SDK call confirms total=0 was rendered, not the loading state.
        expect(sdk.list).toHaveBeenCalled();
    });

    it('shows "Clear filters" button when total=0 with active filters; clicking clears filters', async () => {
        sdk = installMockSdk({ list: makeListMock([], 0) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );

        await screen.findByText(/No records match the current filters/);
        const clearBtn = screen.getByRole('button', { name: /clear filters/i });

        const user = userEvent.setup();
        await user.click(clearBtn);

        // After clear, the table refetches with no filters; verify the call
        // was made with filters unset.
        const lastCall = sdk.list.mock.calls.at(-1);
        expect(lastCall?.[1]?.filters).toBeUndefined();
    });
});
