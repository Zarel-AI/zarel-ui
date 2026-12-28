// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
    buildCatalog,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityTable> drop-in (US1 P1)', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(20), 47) });
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders catalog columns + 20 paginated rows in declared order', async () => {
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );

        // Wait for the first data row to render after the SDK list resolves.
        await screen.findByText('Task 1');
        const rows = screen.getAllByRole('row');
        // 1 header row + 20 data rows
        expect(rows).toHaveLength(21);

        // Header order matches catalog (title, due_date, priority).
        const headers = within(rows[0]!).getAllByRole('columnheader');
        expect(headers).toHaveLength(3);
        expect(headers[0]!.textContent).toMatch(/Title/);
        expect(headers[1]!.textContent).toMatch(/Due date/);
        expect(headers[2]!.textContent).toMatch(/Priority/);
    });

    it('shows "Showing 1–20 of N" pagination text', async () => {
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText(/Showing 1.20 of 47/);
    });

    // No order is NAMED unless the caller names one, so the server applies the entity's
    // declared `default_sort`. The seed used to send `created_at desc`, which replaced it outright.
    it('names no sort by default, so the server applies the declared order, and asks for page 1', async () => {
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await waitFor(() => expect(sdk.list).toHaveBeenCalledTimes(1));
        const callArg = sdk.list.mock.calls[0]?.[1];
        expect(callArg).toEqual({ limit: 20, offset: 0 });
    });

    it('shows the catalog\'s declared default_sort as the order received, without sending it', async () => {
        const catalog = buildCatalog();
        const declared = { ...catalog, entities: [{ ...catalog.entities[0]!, default_sort: [{ field: 'priority', dir: 'desc' as const }] }] };
        render(
            <RenderEnv catalog={declared}>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        expect(screen.getByTestId('sort-header-priority').getAttribute('aria-sort')).toBe('descending');
        expect(screen.getByTestId('sort-header-title').getAttribute('aria-sort')).toBe('none');
        expect(sdk.list.mock.calls[0]?.[1]?.sort).toBeUndefined();
    });

    it('clicking the declared column cycles asc → desc, and its desc goes back to sending no sort', async () => {
        const catalog = buildCatalog();
        const declared = { ...catalog, entities: [{ ...catalog.entities[0]!, default_sort: [{ field: 'priority', dir: 'desc' as const }] }] };
        render(
            <RenderEnv catalog={declared}>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const header = (): HTMLElement => screen.getByTestId('sort-header-priority');

        fireEvent.click(header());
        await waitFor(() => expect(header().getAttribute('aria-sort')).toBe('ascending'));
        await waitFor(() => expect(sdk.list.mock.calls.at(-1)?.[1]?.sort).toEqual([{ field: 'priority', dir: 'asc' }]));

        fireEvent.click(header());
        await waitFor(() => expect(header().getAttribute('aria-sort')).toBe('descending'));
        // The declared order is never sent back by name: an order equal to it is stored as none.
        await waitFor(() => expect(sdk.list.mock.calls.at(-1)?.[1]?.sort).toBeUndefined());
    });

    it('a stated defaultSort is sent by name, and shown instead of the declared one', async () => {
        const catalog = buildCatalog();
        const declared = { ...catalog, entities: [{ ...catalog.entities[0]!, default_sort: [{ field: 'priority', dir: 'desc' as const }] }] };
        render(
            <RenderEnv catalog={declared}>
                <EntityTable entity="tasks" defaultSort={[{ field: 'title', dir: 'asc' }]} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        expect(sdk.list.mock.calls[0]?.[1]?.sort).toEqual([{ field: 'title', dir: 'asc' }]);
        expect(screen.getByTestId('sort-header-title').getAttribute('aria-sort')).toBe('ascending');
        expect(screen.getByTestId('sort-header-priority').getAttribute('aria-sort')).toBe('none');
    });
});
