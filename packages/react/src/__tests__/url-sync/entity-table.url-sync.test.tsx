// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
} from '../list/test-helpers.js';

describe('<EntityTable urlSync> integration (US6)', () => {
    beforeEach(() => {
        // Reset URL between tests.
        window.history.replaceState({}, '', '/');
    });

    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
        window.history.replaceState({}, '', '/');
    });

    it('does NOT touch URL when urlSync is undefined (default off)', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        // URL should still be the test default.
        expect(window.location.search).toBe('');
    });

    it('mirrors filter changes to URL when urlSync is true', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" urlSync defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        await waitFor(() => {
            expect(window.location.search).toContain('filters=');
        });
        const params = new URLSearchParams(window.location.search);
        expect(JSON.parse(params.get('filters')!)).toEqual({ priority: 'high' });
    });

    it('namespace prefix scopes URL keys', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" urlSync="tasks" defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        await waitFor(() => {
            expect(window.location.search).toContain('tasks_filters=');
        });
        // Non-namespaced `filters` key should NOT be set.
        const params = new URLSearchParams(window.location.search);
        expect(params.get('filters')).toBeNull();
    });

    it('initial URL state hydrates the table on mount', async () => {
        const filters = { priority: 'high' };
        window.history.replaceState({}, '', `/?filters=${encodeURIComponent(JSON.stringify(filters))}`);

        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" urlSync />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        // The active chip toolbar should reflect the URL filter.
        await waitFor(() => {
            expect(screen.getByTestId('filter-chip-priority')).toBeInTheDocument();
        });
    });

    it('removes URL params when state returns to defaults', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" urlSync defaultFilters={{ priority: 'high' }} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        await waitFor(() => expect(window.location.search).toContain('filters='));

        // Click × to remove the filter chip.
        await userEvent.setup().click(screen.getByTestId('filter-chip-remove-priority'));
        await waitFor(() => {
            const params = new URLSearchParams(window.location.search);
            expect(params.get('filters')).toBeNull();
        });
    });
});
