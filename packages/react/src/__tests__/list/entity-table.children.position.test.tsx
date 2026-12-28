// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { EntityTable, EntityColumn } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
} from './test-helpers.js';

describe('<EntityColumn position> (US2 / FR-C04)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('position="start" puts virtual at index 0', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="select" virtual position="start" header="✓" render={() => <input type="checkbox" />} />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const headers = within(screen.getAllByRole('row')[0]!).getAllByRole('columnheader');
        expect(headers[0]!.textContent).toBe('✓');
    });

    it('position={number} inserts at given index', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="middle" virtual position={2} header="Middle" render={() => <span>X</span>} />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const headers = within(screen.getAllByRole('row')[0]!).getAllByRole('columnheader');
        // Catalog: title, due_date, priority. Insert at 2 → title, due_date, Middle, priority.
        expect(headers[0]!.textContent).toMatch(/Title/);
        expect(headers[1]!.textContent).toMatch(/Due date/);
        expect(headers[2]!.textContent).toBe('Middle');
        expect(headers[3]!.textContent).toMatch(/Priority/);
    });

    it('default position is "end"', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="actions" virtual header="Actions" render={() => <span>A</span>} />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const headers = within(screen.getAllByRole('row')[0]!).getAllByRole('columnheader');
        expect(headers[3]!.textContent).toBe('Actions');
    });
});
