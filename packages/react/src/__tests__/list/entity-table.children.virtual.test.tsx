// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityTable, EntityColumn } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
} from './test-helpers.js';

describe('<EntityTable> + virtual <EntityColumn> (US2 scenario 2)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('adds a 6th column at end with custom render; click does not navigate', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        const onDelete = vi.fn();
        render(
            <RenderEnv>
                <EntityTable entity="tasks" rowHref={(r) => `/tasks/${r.id}`}>
                    <EntityColumn
                        name="actions"
                        virtual
                        position="end"
                        header="Actions"
                        render={(record) => (
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); e.preventDefault(); onDelete(record.id); }}
                            >
                                Delete
                            </button>
                        )}
                    />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const headers = within(screen.getAllByRole('row')[0]!).getAllByRole('columnheader');
        // catalog has 3 fields → with virtual at end, 4 headers
        expect(headers).toHaveLength(4);
        expect(headers[3]!.textContent).toBe('Actions');

        const deleteBtns = screen.getAllByRole('button', { name: /delete/i });
        expect(deleteBtns).toHaveLength(2);
        await userEvent.setup().click(deleteBtns[0]!);
        expect(onDelete).toHaveBeenCalledWith(1);
    });
});
