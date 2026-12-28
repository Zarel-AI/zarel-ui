// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What the people a staged rule stops are told, beside the changeset. The platform wrote each
// staged check's label in every language; the person reads it before applying and can rewrite it. A
// rule the platform could not put into words has none, and Apply waits until it is written.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import type { ChangesetView, StagedCheckLabelView } from '../../conversation/types.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';
import { DEFAULT_VIEW, installMockChangesetFetcher, uninstallMockChangesetFetcher } from './mock-changeset-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
    uninstallMockChangesetFetcher();
});

const EN = { label: 'Daily withdrawal total', description: 'Creating a withdrawal request is not allowed past 500,000 a day.' };
const ES = { label: 'Total diario de retiros', description: 'No se permite pedir más de 500.000 por día.' };

const LABELLED: StagedCheckLabelView = { entity: 'withdrawal_requests', check: 'daily_withdrawal_total', labels: { en: EN, es: ES } };
const UNWORDED: StagedCheckLabelView = { entity: 'withdrawal_requests', check: 'monthly_note', labels: { en: null, es: null } };

const viewWith = (checkLabels: StagedCheckLabelView[]): ChangesetView => ({ ...DEFAULT_VIEW, checkLabels });

async function stageOne(): Promise<void> {
    installMockConversationFetcher({
        services: [{ name: 'svc-a', label: 'A' }],
        sendImpl: async (i) => ({ success: true, message: `staged: ${i.message}`, changesetId: 'cs-1' }),
    });
    render(<Conversation scope="contract" />);
    await waitFor(() => expect(screen.getAllByRole('textbox')[0]).not.toBeDisabled());
    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'no more than 500,000 a day' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByTestId('changeset-region');
}

describe('<ChangesetRegion> — a staged rule\'s label', () => {
    test('shows each staged rule\'s name and text in every language, and Apply is offered', async () => {
        installMockChangesetFetcher({ views: { 'cs-1': viewWith([LABELLED]) } });
        await stageOne();

        const form = await screen.findByTestId('changeset-check-label');
        expect(form).toHaveAttribute('data-check', 'withdrawal_requests.daily_withdrawal_total');
        expect(within(form).getByTestId('changeset-check-label-en-label')).toHaveValue(EN.label);
        expect(within(form).getByTestId('changeset-check-label-en-description')).toHaveValue(EN.description);
        expect(within(form).getByTestId('changeset-check-label-es-label')).toHaveValue(ES.label);
        expect(within(form).getByTestId('changeset-check-label-es-description')).toHaveValue(ES.description);
        expect(within(form).queryByTestId('changeset-check-label-missing')).not.toBeInTheDocument();
        expect(screen.getByTestId('changeset-apply')).not.toBeDisabled();
    });

    test('a rule with no text is said, Apply waits, and writing it in every language saves and reads the changeset again', async () => {
        const cs = installMockChangesetFetcher({ views: { 'cs-1': viewWith([UNWORDED]) } });
        await stageOne();

        const form = await screen.findByTestId('changeset-check-label');
        expect(within(form).getByTestId('changeset-check-label-missing')).toBeInTheDocument();
        expect(screen.getByTestId('changeset-apply-needs-labels')).toBeInTheDocument();
        expect(screen.getByTestId('changeset-apply')).toBeDisabled();

        // Half written: refused here, and nothing is sent.
        fireEvent.change(within(form).getByTestId('changeset-check-label-en-label'), { target: { value: EN.label } });
        fireEvent.click(within(form).getByTestId('changeset-check-label-save'));
        expect(await within(form).findByTestId('changeset-check-label-error')).toHaveTextContent('every language');
        expect(cs.putCheckLabelsCalls).toEqual([]);

        fireEvent.change(within(form).getByTestId('changeset-check-label-en-description'), { target: { value: EN.description } });
        fireEvent.change(within(form).getByTestId('changeset-check-label-es-label'), { target: { value: ES.label } });
        fireEvent.change(within(form).getByTestId('changeset-check-label-es-description'), { target: { value: ES.description } });
        const reads = cs.getCalls.length;
        cs.setView('cs-1', viewWith([{ ...UNWORDED, labels: { en: EN, es: ES } }]));
        fireEvent.click(within(form).getByTestId('changeset-check-label-save'));

        await waitFor(() => expect(cs.putCheckLabelsCalls).toEqual([
            { id: 'cs-1', entity: 'withdrawal_requests', check: 'monthly_note', labels: { en: EN, es: ES } },
        ]));
        await waitFor(() => expect(cs.getCalls.length).toBe(reads + 1));
        await waitFor(() => expect(screen.getByTestId('changeset-apply')).not.toBeDisabled());
        expect(screen.queryByTestId('changeset-check-label-missing')).not.toBeInTheDocument();
    });

    test('a save the server refuses is said, and the words stay', async () => {
        installMockChangesetFetcher({
            views: { 'cs-1': viewWith([LABELLED]) },
            putCheckLabelsImpl: async () => { throw new Error('refused'); },
        });
        await stageOne();

        const form = await screen.findByTestId('changeset-check-label');
        fireEvent.change(within(form).getByTestId('changeset-check-label-es-label'), { target: { value: 'Tope diario' } });
        fireEvent.click(within(form).getByTestId('changeset-check-label-save'));
        expect(await within(form).findByTestId('changeset-check-label-error')).toHaveTextContent('could not be saved');
        expect(within(form).getByTestId('changeset-check-label-es-label')).toHaveValue('Tope diario');
    });

    test('words changed and not saved hold Apply, and saving them lets it go', async () => {
        const cs = installMockChangesetFetcher({ views: { 'cs-1': viewWith([LABELLED]) } });
        await stageOne();

        const form = await screen.findByTestId('changeset-check-label');
        expect(screen.getByTestId('changeset-apply')).not.toBeDisabled();
        fireEvent.change(within(form).getByTestId('changeset-check-label-es-label'), { target: { value: 'Tope diario' } });
        await waitFor(() => expect(screen.getByTestId('changeset-apply')).toBeDisabled());
        expect(screen.getByTestId('changeset-apply-unsaved-labels')).toBeInTheDocument();

        // Typed back to what the changeset holds: nothing is unsaved.
        fireEvent.change(within(form).getByTestId('changeset-check-label-es-label'), { target: { value: ES.label } });
        await waitFor(() => expect(screen.getByTestId('changeset-apply')).not.toBeDisabled());

        fireEvent.change(within(form).getByTestId('changeset-check-label-es-label'), { target: { value: 'Tope diario' } });
        cs.setView('cs-1', viewWith([{ ...LABELLED, labels: { en: EN, es: { ...ES, label: 'Tope diario' } } }]));
        fireEvent.click(within(form).getByTestId('changeset-check-label-save'));
        await waitFor(() => expect(screen.getByTestId('changeset-apply')).not.toBeDisabled());
        expect(screen.queryByTestId('changeset-apply-unsaved-labels')).not.toBeInTheDocument();
    });

    test('a turn that relabels a staged rule replaces the words its form held', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async (i) => ({ success: true, message: `staged: ${i.message}`, changesetId: 'cs-1' }),
        });
        const cs = installMockChangesetFetcher({ views: { 'cs-1': viewWith([LABELLED]) } });
        render(<Conversation scope="contract" />);
        // The composer is the last textbox: the region's label fields render above it.
        const composer = (): HTMLElement => screen.getAllByRole('textbox').at(-1)!;
        const send = async (message: string): Promise<void> => {
            await waitFor(() => expect(composer()).not.toBeDisabled());
            fireEvent.change(composer(), { target: { value: message } });
            fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        };
        await send('no more than 500,000 a day');
        expect(within(await screen.findByTestId('changeset-check-label')).getByTestId('changeset-check-label-en-description')).toHaveValue(EN.description);

        const restated = { label: 'Daily withdrawal total', description: 'Creating a withdrawal request is not allowed past 400,000 a day.' };
        cs.setView('cs-1', viewWith([{ ...LABELLED, labels: { en: restated, es: ES } }]));
        await send('make it 400,000');
        await waitFor(() => expect(screen.getByTestId('changeset-check-label-en-description')).toHaveValue(restated.description));
    });

    test('a changeset that stages no rule shows no labels', async () => {
        installMockChangesetFetcher();
        await stageOne();
        expect(screen.queryByTestId('changeset-check-labels')).not.toBeInTheDocument();
    });
});
