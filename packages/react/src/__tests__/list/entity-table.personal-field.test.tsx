// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// ADR-0153 D1 — a `personal` field is never offered as a sort or a filter: the list door refuses
// both, so offering either is a control that can only answer an error. Each beside the same
// table's ordinary field, which is offered.
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityColumn, EntityTable } from '../../index';
import {
    RenderEnv,
    buildCatalog,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
    TASKS_FIELDS,
} from './test-helpers';

const catalog = buildCatalog([
    ...TASKS_FIELDS,
    { name: 'email', type: 'string', required: false, label: 'Email', personal: true },
]);

describe('<EntityTable> and a personal field (ADR-0153 D1)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('does not make a personal column sortable, even when an override asks for it', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv catalog={catalog}>
                <EntityTable entity="tasks">
                    <EntityColumn name="email" sortable />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        expect(screen.queryByTestId('sort-header-email')).toBeNull();
        // CONTROL — the ordinary column beside it is sortable.
        expect(screen.getByTestId('sort-header-title')).toBeInTheDocument();
    });

    it('does not offer a personal field as a filter', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv catalog={catalog}>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const user = userEvent.setup();
        await user.click(screen.getByTestId('filter-add-button'));
        await user.click(screen.getByTestId('filter-field-select'));
        const options = within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent);
        expect(options).not.toContain('Email');
        // CONTROL — the ordinary fields are offered.
        expect(options).toContain('Title');
    });
});
