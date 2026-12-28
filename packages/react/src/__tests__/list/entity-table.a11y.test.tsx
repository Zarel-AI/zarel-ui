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
} from './test-helpers.js';

describe('<EntityTable> a11y posture (SC-015 / FR-K06)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('aria-busy="true" on loading skeleton', async () => {
        let resolveList: ((v: unknown) => void) | undefined;
        const pending = new Promise((r) => { resolveList = r; });
        installMockSdk({ list: vi.fn(() => pending) as never });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        const busy = await waitFor(() => document.querySelector('[aria-busy="true"]'));
        expect(busy).not.toBeNull();
        resolveList?.({ records: [], total: 0 });
    });

    it('role="alert" on inline error alert', async () => {
        installMockSdk({ list: vi.fn(async () => { throw new Error('boom'); }) as never });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        const alert = await screen.findByRole('alert');
        expect(alert).toBeInTheDocument();
    });

    it('aria-sort on sortable headers reflects current dir', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const titleHeader = screen.getByTestId('sort-header-title');
        expect(titleHeader.getAttribute('aria-sort')).toBe('none');

        await userEvent.setup().click(titleHeader);
        await waitFor(() => {
            expect(screen.getByTestId('sort-header-title').getAttribute('aria-sort')).toBe('ascending');
        });
    });

    it('column headers use scope="col"', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const headers = screen.getAllByRole('columnheader');
        for (const th of headers) {
            expect(th.getAttribute('scope')).toBe('col');
        }
    });

    it('keyboard nav: Tab through chip toolbar → headers → pagination', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 5) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');

        const user = userEvent.setup();
        // Tab from document body → first focusable should be "+ Add filter"
        // (the only interactive element above the table).
        await user.tab();
        expect(document.activeElement).toBe(screen.getByTestId('filter-add-button'));

        // Next Tab lands on the first sortable column header (title).
        await user.tab();
        expect(document.activeElement).toBe(screen.getByTestId('sort-header-title'));
    });
});
