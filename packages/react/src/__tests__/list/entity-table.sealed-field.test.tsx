// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// ADR-0153 Amendment 20 — a `personal` field is sorted and filtered by like any other, with the
// operators a sealed value answers (the server opens it in memory); a field the database cannot compute
// (`not_queryable`) still is neither, because the list door refuses it. Each beside the ordinary field.
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityColumn, EntityTable } from '../../index.js';
import {
    RenderEnv,
    buildCatalog,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
    TASKS_FIELDS,
} from './test-helpers.js';

const catalog = buildCatalog([
    ...TASKS_FIELDS,
    { name: 'email', type: 'string', required: false, label: 'Email', personal: true },
    { name: 'score', type: 'number', required: false, label: 'Score', personal: true },
    { name: 'dearer', type: 'boolean', required: false, label: 'Dearer', not_queryable: 'it compares amounts with a currency' },
]);

describe('<EntityTable> and a personal field (ADR-0153 Amendment 20)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('makes a personal column sortable, and a column the database cannot compute never', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv catalog={catalog}>
                <EntityTable entity="tasks">
                    <EntityColumn name="email" />
                    <EntityColumn name="dearer" sortable />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        expect(screen.getByTestId('sort-header-email')).toBeInTheDocument();
        expect(screen.queryByTestId('sort-header-dearer')).toBeNull();
        // CONTROL — the ordinary column beside it is sortable.
        expect(screen.getByTestId('sort-header-title')).toBeInTheDocument();
    });

    async function operatorsOffered(field: string): Promise<Array<string | null>> {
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
        await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: field }));
        await user.click(screen.getByTestId('filter-op-select'));
        return within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent);
    }

    it('offers a personal text the operators a sealed value answers, and none it refuses', async () => {
        const offered = await operatorsOffered('Email');
        expect(offered).toEqual(expect.arrayContaining(['is', 'contains', 'starts with', 'ends with', 'is empty', 'is not empty']));
        expect(offered).not.toContain('is not');
    });

    it('offers a personal number equality and emptiness, and no range', async () => {
        const offered = await operatorsOffered('Score');
        expect(offered).toEqual(expect.arrayContaining(['is', 'is empty', 'is not empty']));
        expect(offered).not.toContain('>');
        expect(offered).not.toContain('between');
    });

    it('does not offer a field the database cannot compute as a filter', async () => {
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
        expect(options).toEqual(expect.arrayContaining(['Title', 'Email']));
        expect(options).not.toContain('Dearer');
    });
});
