// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * US1 behavior — single `reference` typeahead picker (NG-002).
 */

import { describe, it, expect, afterEach, vi, type Mock } from 'vitest';
import { act, render, screen, type RenderResult } from '@testing-library/react';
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
    name: 'plan', type: 'reference', required: false, references: 'plans', display_field: 'plan_code',
};

function listMock(records: RecordData[]): Mock<RecordsFetcher['list']> {
    return vi.fn<RecordsFetcher['list']>(async (): Promise<RecordListResponse> => ({ records, total: records.length }));
}

afterEach(() => {
    uninstallMockSdk();
    vi.restoreAllMocks();
});

describe('ReferenceInput — single', () => {
    it('the clear button DRAWS its glyph, so no font has to carry it', () => {
        // It was the character U+2715, which `next/font`'s `latin` subset does not carry and
        // neither does any of the 16 fonts the dev host has: the button rendered as an empty box.
        // The accessible name is unchanged; what must not come back is a TEXT glyph.
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={1} displayLabel="acme" onChange={() => {}} />,
        );
        const clear = screen.getByRole('button', { name: 'Clear selection' });
        expect(clear.querySelector('svg')).not.toBeNull();
        expect(clear.textContent).toBe('');
    });

    it('searches, lists labeled candidates, and stores the selected id', async () => {
        installMockSdk({ list: listMock([{ id: 1, plan_code: 'acme' }, { id: 2, plan_code: 'acorn' }]) });
        const onChange = vi.fn();
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={onChange} />);

        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'ac');
        await debounced();

        const option = await screen.findByText('acme');
        expect(screen.getByText('acorn')).toBeInTheDocument();
        await userEvent.click(option);
        expect(onChange).toHaveBeenCalledWith(1);
        // Regression: the picked label must be remembered (not revert to entity#id
        // or a stale displayLabel).
        expect(screen.getByRole('combobox')).toHaveValue('acme');
    });

    it('shows the current selection label on edit (from displayLabel)', () => {
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={5} displayLabel="gold-plan" onChange={() => {}} />,
        );
        expect(screen.getByRole('combobox')).toHaveValue('gold-plan');
    });

    it('keeps the selection label visible on focus (does not blank out)', async () => {
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={5} displayLabel="gold-plan" onChange={() => {}} />,
        );
        const input = screen.getByRole('combobox');
        await userEvent.click(input); // focus
        expect(input).toHaveValue('gold-plan');
    });

    it('preserves an intentionally-blank label instead of showing entity#id', () => {
        renderWithClient(
            <ReferenceInput id="f" field={field} label="Owner" value={5} displayLabel="" onChange={() => {}} />,
        );
        expect(screen.getByRole('combobox')).toHaveValue('');
    });

    it('falls back to entity#id when no label is available', () => {
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={9} onChange={() => {}} />);
        expect(screen.getByRole('combobox')).toHaveValue('plans#9');
    });

    it('shows a no-matches state when the search returns nothing', async () => {
        installMockSdk({ list: listMock([]) });
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'zz');
        await debounced();
        expect(await screen.findByText('No matches')).toBeInTheDocument();
    });

    // Past the engine's limit for a search by a part, the person is told to type the whole name: not "No matches".
    it('tells a person to narrow the search, not that it failed, when no whole value is answered either', async () => {
        const tooWide = Object.assign(new Error('too many'), { name: 'ZarelAPIError', code: 'search_too_wide', status: 400 });
        installMockSdk({ list: vi.fn<RecordsFetcher['list']>(async () => { throw tooWide; }) });
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'zz');
        await debounced();
        expect(await screen.findByText('This search reaches too many records. Narrow your search.')).toBeInTheDocument();
        expect(screen.queryByText(/Type the whole name/)).not.toBeInTheDocument();
        expect(screen.queryByText('No matches')).not.toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('tells a person to type the whole name when the search by part is too wide and the whole name found nothing', async () => {
        const tooWide = Object.assign(new Error('too many'), { name: 'ZarelAPIError', code: 'search_too_wide', status: 400 });
        installMockSdk({ list: vi.fn<RecordsFetcher['list']>(async (_entity, query) => {
            if ((query?.filters?.plan_code as { op: string }).op === 'contains') throw tooWide;
            return { records: [], total: 0 };
        }) });
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'zz');
        await debounced();
        expect(await screen.findByText(/too many to search by part of a name/)).toBeInTheDocument();
        expect(screen.queryByText('No matches')).not.toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // A search that cannot run must not read as a search that found nothing.
    it('shows an alert, not "No matches", when the search fails', async () => {
        installMockSdk({ list: vi.fn(async () => { throw new Error('upstream refused'); }) });
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'zz');
        await debounced();
        expect(await screen.findByRole('alert')).toHaveTextContent(/Search failed/);
        expect(screen.queryByText('No matches')).not.toBeInTheDocument();
    });

    // The shape the original report was filed on: a host that never registered a records fetcher. The
    // registry throws inside the query, not at mount, so this is the only place it can show.
    it('shows an alert, not "No matches", when no records fetcher is registered', async () => {
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'zz');
        await debounced();
        expect(await screen.findByRole('alert')).toHaveTextContent(/Search failed/);
        expect(screen.queryByText('No matches')).not.toBeInTheDocument();
    });

    it('shows a "refine" hint when more than the cap match', async () => {
        const many: RecordData[] = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, plan_code: `ac${i}` }));
        installMockSdk({ list: listMock(many) });
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'ac');
        await debounced();
        expect(await screen.findByText(/Refine your search/i)).toBeInTheDocument();
    });

    it('supports keyboard selection (ArrowDown + Enter)', async () => {
        installMockSdk({ list: listMock([{ id: 7, plan_code: 'alpha' }, { id: 8, plan_code: 'alto' }]) });
        const onChange = vi.fn();
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={onChange} />);
        const input = screen.getByRole('combobox');
        await userEvent.click(input);
        await userEvent.type(input, 'al');
        await debounced();
        await screen.findByText('alpha');
        await userEvent.keyboard('{ArrowDown}{Enter}');
        expect(onChange).toHaveBeenCalledWith(8);
    });

    it('exposes combobox + listbox ARIA roles', async () => {
        installMockSdk({ list: listMock([{ id: 1, plan_code: 'acme' }]) });
        renderWithClient(<ReferenceInput id="f" field={field} label="Owner" value={undefined} onChange={() => {}} />);
        const input = screen.getByRole('combobox');
        expect(input).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(input);
        await userEvent.type(input, 'ac');
        await debounced();
        expect(await screen.findByRole('listbox')).toBeInTheDocument();
        expect(input).toHaveAttribute('aria-expanded', 'true');
        expect((await screen.findAllByRole('option')).length).toBeGreaterThan(0);
    });
});
