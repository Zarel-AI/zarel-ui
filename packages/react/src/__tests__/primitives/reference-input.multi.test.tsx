// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * US2 behavior — multi `reference[]` typeahead picker with chips (NG-002).
 */

import { describe, it, expect, afterEach, vi, type Mock } from 'vitest';
import { act, render, screen, type RenderResult, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FieldToolDefinition, RecordData, RecordListResponse } from '@zarel-ai/sdk';
import type { RecordsFetcher } from '../../records/records-fetcher.js';
import { ReferenceInput } from '../../primitives/types/reference-input.js';
import { SEARCH_DEBOUNCE_MS } from '../../records/use-record-search.js';
import { createManualScheduler, type ManualScheduler } from '../../scheduler/index.js';
import { installMockSdk, uninstallMockSdk } from '../list/test-helpers.js';
import { testWrapper } from '../test-wrapper.js';

// The search's debounce runs on this scheduler, and each case moves it past the window by hand.
let scheduler: ManualScheduler;

/** The typed query has held still for the debounce window. */
async function debounced(): Promise<void> {
    await act(async () => { scheduler.advance(SEARCH_DEBOUNCE_MS); });
}

function renderWithClient(ui: React.ReactElement): RenderResult {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    scheduler = createManualScheduler();
    return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>, { wrapper: testWrapper(scheduler) });
}

const field: FieldToolDefinition = {
    name: 'members', type: 'reference[]', required: false, references: 'users', display_field: 'name',
};

function listMock(records: RecordData[]): Mock<RecordsFetcher['list']> {
    return vi.fn<RecordsFetcher['list']>(async (): Promise<RecordListResponse> => ({ records, total: records.length }));
}

afterEach(() => {
    uninstallMockSdk();
    vi.restoreAllMocks();
});

describe('ReferenceInput — reference[]', () => {
    it('a chip\u2019s remove button DRAWS its glyph, so no font has to carry it', () => {
        // Same defect as the single picker's clear button: U+2715 is in no font this package's
        // hosts load, so the control rendered as an empty box. The name stays; the glyph is drawn.
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={[1]} displayLabel={['alice']} onChange={() => {}} />,
        );
        const remove = screen.getByRole('button', { name: 'Remove' });
        expect(remove.querySelector('svg')).not.toBeNull();
        expect(remove.textContent).toBe('');
    });

    it('adds a selected record as a chip and appends its id', async () => {
        installMockSdk({ list: listMock([{ id: 1, name: 'alice' }, { id: 2, name: 'anton' }]) });
        const onChange = vi.fn();
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={[]} onChange={onChange} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'an');
        await debounced();
        await userEvent.click(await screen.findByText('anton'));
        expect(onChange).toHaveBeenCalledWith([2]);
    });

    it('renders existing values as chips using positional ref_labels', () => {
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={[1, 2]} displayLabel={['alice', 'bob']} onChange={() => {}} />,
        );
        expect(screen.getByText('alice')).toBeInTheDocument();
        expect(screen.getByText('bob')).toBeInTheDocument();
    });

    it('falls back to entity#id for a value whose label is not available', () => {
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={[1, 9]} displayLabel={['alice', null]} onChange={() => {}} />,
        );
        expect(screen.getByText('alice')).toBeInTheDocument();
        expect(screen.getByText('users#9')).toBeInTheDocument();
    });

    it('preserves ids it does not recognize (no silent data loss on edit)', async () => {
        installMockSdk({ list: listMock([{ id: 3, name: 'carol' }]) });
        const onChange = vi.fn();
        // A value carrying a string id alongside a number id — both must survive an add.
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={[1, 'x9']} displayLabel={['alice', 'legacy']} onChange={onChange} />,
        );
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'ca');
        await debounced();
        await userEvent.click(await screen.findByText('carol'));
        // The pre-existing string id 'x9' must NOT be dropped.
        expect(onChange).toHaveBeenCalledWith([1, 'x9', 3]);
    });

    it('removes a chip and drops its id, preserving order', async () => {
        const onChange = vi.fn();
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={[1, 2, 3]} displayLabel={['alice', 'bob', 'carol']} onChange={onChange} />,
        );
        // Remove 'bob' (id 2).
        const bobChip = screen.getByText('bob').closest('div')!;
        await userEvent.click(within(bobChip).getByRole('button', { name: 'Remove' }));
        expect(onChange).toHaveBeenCalledWith([1, 3]);
    });

    it('does not offer already-selected records as candidates (no duplicates)', async () => {
        installMockSdk({ list: listMock([{ id: 1, name: 'alice' }, { id: 2, name: 'anton' }]) });
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={[1]} displayLabel={['alice']} onChange={() => {}} />,
        );
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'an');
        await debounced();
        // 'anton' is a candidate; 'alice' (already selected) must not appear as an option.
        await screen.findByText('anton');
        const listbox = screen.getByRole('listbox');
        expect(within(listbox).getByText('anton')).toBeInTheDocument();
        expect(within(listbox).queryByText('alice')).toBeNull();
    });

    // A search that cannot run must not read as a search that found nothing.
    it('shows an alert, not "No matches", when the search fails', async () => {
        installMockSdk({ list: vi.fn(async () => { throw new Error('upstream refused'); }) });
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={[]} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'zz');
        await debounced();
        expect(await screen.findByRole('alert')).toHaveTextContent(/Search failed/);
        expect(screen.queryByText('No matches')).not.toBeInTheDocument();
    });
});
