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

describe('<EntityTable> + <EntityColumn> override (US2 scenario 1)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('overrides only the targeted column cell; others render via default <FieldDisplay>', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="due_date" render={() => <span data-testid="custom-due">Tomorrow</span>} />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        // Custom override for due_date appears.
        const customCells = screen.getAllByTestId('custom-due');
        expect(customCells).toHaveLength(2);
        // Title still renders via <FieldDisplay> (text "Task 1" is the field value).
        expect(screen.getByText('Task 1')).toBeInTheDocument();
    });

    it('keeps catalog column order unchanged when overrides are present', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="title" header="Custom Title" />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const headers = within(screen.getAllByRole('row')[0]!).getAllByRole('columnheader');
        expect(headers[0]!.textContent).toBe('Custom Title');
        expect(headers[1]!.textContent).toMatch(/Due date/);
        expect(headers[2]!.textContent).toMatch(/Priority/);
    });
});
