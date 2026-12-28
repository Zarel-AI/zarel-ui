// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A contract-required confirmation is given by an explicit decision, never by a message: the
// region renders while one is pending, its buttons send the decision addressed by the pending id,
// and every answered turn replaces what is pending.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import type { PendingConfirmationView } from '../../conversation/types.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import { formatMessage } from '../../i18n/format-message.js';
import type { I18nContextValue } from '../../i18n/i18n-context.js';
import {
    installMockConversationFetcher,
    uninstallMockConversationFetcher,
    type MockConversationFetcherConfig,
    type MockConversationFetcherHandle,
} from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

const PENDING: PendingConfirmationView = {
    id: '6f9619ff-8b86-4011-b42d-00c04fc964ff',
    scope: 'action',
    prompt: 'Approve limit 12?',
};

const NOT_PENDING = {
    en: 'This confirmation is no longer waiting for an answer: it was already decided, replaced by a newer one, or it expired.',
    es: 'Esta confirmación ya no espera respuesta: ya se decidió, se reemplazó por otra más nueva o venció.',
} as const;

async function typeAndSend(text: string): Promise<void> {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

async function renderWithPending(decideImpl?: MockConversationFetcherConfig['decideImpl']): Promise<MockConversationFetcherHandle> {
    const handle = installMockConversationFetcher({
        services: [{ name: 'svc-a', label: 'A' }],
        // As the runtime answers it: the reply states the prompt the region does not repeat.
        sendImpl: async () => ({ success: true, message: 'Nothing has been changed yet: this needs your confirmation first. Approve limit 12?', pendingConfirmation: PENDING }),
        ...(decideImpl !== undefined ? { decideImpl } : {}),
    });
    render(<Conversation scope="runtime" />);
    await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
    await typeAndSend('approve limit 12');
    await screen.findByTestId('confirmation-region');
    return handle;
}

describe('<Conversation> — a pending confirmation is decided, not typed', () => {
    test('no region renders while nothing is pending', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await typeAndSend('hello');
        await screen.findByText('echo: hello');
        expect(screen.queryByTestId('confirmation-region')).toBeNull();
    });

    test('the region asks for the decision without repeating the prompt the reply states, and Confirm sends it on the pending id', async () => {
        const handle = await renderWithPending();
        // The runtime states the prompt in the reply that left the confirmation pending: the thread
        // shows it once, and the region only asks for the decision.
        expect(screen.getAllByText(/Approve limit 12\?/)).toHaveLength(1);
        expect(within(screen.getByTestId('confirmation-region')).queryByText(/Approve limit 12\?/)).toBeNull();

        fireEvent.click(screen.getByTestId('confirmation-confirm'));

        await screen.findByText('decided: confirm');
        expect(handle.decidedWith).toEqual([{ sessionKey: 'sess-1', id: PENDING.id, decision: 'confirm' }]);
        // Answered and nothing left pending: the region goes away.
        expect(screen.queryByTestId('confirmation-region')).toBeNull();
    });

    test('the region shows when the confirmation expires, in the reader\'s zone and words', async () => {
        const expiresAt = '2026-10-13T14:05:00.000Z';
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => ({ success: true, message: 'This needs your confirmation.', pendingConfirmation: { ...PENDING, expiresAt } }),
        });
        const t: I18nContextValue['t'] = (key, vars) => {
            const template = defaultMessages.en[key];
            return template === undefined ? key : formatMessage(template, vars);
        };
        render(<I18nProvider value={{ locale: 'en', timeZone: 'UTC', t }}><Conversation scope="runtime" /></I18nProvider>);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await typeAndSend('approve limit 12');

        const when = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(expiresAt));
        expect(await screen.findByTestId('confirmation-expires')).toHaveTextContent(`Answer before ${when}.`);
    });

    test('a Spanish reader is told the deadline in Spanish', async () => {
        const expiresAt = '2026-10-13T14:05:00.000Z';
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => ({ success: true, message: 'Hace falta tu confirmación.', pendingConfirmation: { ...PENDING, expiresAt } }),
        });
        const t: I18nContextValue['t'] = (key, vars) => {
            const template = defaultMessages.es[key] ?? defaultMessages.en[key];
            return template === undefined ? key : formatMessage(template, vars);
        };
        render(<I18nProvider value={{ locale: 'es', timeZone: 'UTC', t }}><Conversation scope="runtime" /></I18nProvider>);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'aprobar límite 12' } });
        fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));

        const when = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(expiresAt));
        expect(await screen.findByTestId('confirmation-expires')).toHaveTextContent(`Respondé antes del ${when}.`);
    });

    test('no deadline line when the confirmation carries none — the control', async () => {
        await renderWithPending();
        expect(screen.queryByTestId('confirmation-expires')).toBeNull();
    });

    test('Cancel sends a decline', async () => {
        const handle = await renderWithPending();
        fireEvent.click(screen.getByTestId('confirmation-decline'));
        await screen.findByText('decided: decline');
        expect(handle.decidedWith[0]?.decision).toBe('decline');
    });

    test('typing "yes" is an ordinary send, never a decision', async () => {
        const handle = await renderWithPending();
        await typeAndSend('yes');
        await waitFor(() => expect(handle.sentWith).toHaveLength(2));
        expect(handle.decidedWith).toHaveLength(0);
    });

    test('a re-challenge replaces the pending confirmation with the new one', async () => {
        const next: PendingConfirmationView = { ...PENDING, id: '00000000-0000-4000-8000-000000000001', prompt: 'It expired. Approve limit 12?' };
        const handle = await renderWithPending(async () => ({ success: true, message: 'Asked again. It expired. Approve limit 12?', pendingConfirmation: next }));
        fireEvent.click(screen.getByTestId('confirmation-confirm'));
        await screen.findByText('Asked again. It expired. Approve limit 12?');
        expect(screen.getByTestId('confirmation-region')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('confirmation-confirm'));
        await waitFor(() => expect(handle.decidedWith).toHaveLength(2));
        expect(handle.decidedWith[1]?.id).toBe(next.id);
    });

    test('a decision refused as no longer pending takes the control away, and says so in the reader\'s words', async () => {
        const refusal = `no confirmation '${PENDING.id}' is pending in this session`;
        const handle = await renderWithPending(async () => {
            throw Object.assign(new Error(refusal), { status: 404, code: 'CONFIRMATION_NOT_PENDING', message: refusal });
        });
        fireEvent.click(screen.getByTestId('confirmation-confirm'));

        // The server's words are English-only and name the challenge's internal id.
        expect(await screen.findByText(NOT_PENDING.en)).toBeInTheDocument();
        expect(screen.queryByText(refusal)).toBeNull();
        expect(document.body.textContent).not.toContain(PENDING.id);
        // The dead id is not offered again: the next click would be refused the same way.
        expect(screen.queryByTestId('confirmation-region')).toBeNull();
        // The session is alive — only the decision was stale — so it is not reported as gone.
        expect(screen.queryByText('This conversation is no longer available.')).toBeNull();
        expect(handle.decidedWith).toHaveLength(1);
    });

    test('a Spanish reader is told the same in Spanish, without the id', async () => {
        const refusal = `no confirmation '${PENDING.id}' is pending in this session`;
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => ({ success: true, message: 'Hace falta tu confirmación.', pendingConfirmation: PENDING }),
            decideImpl: async () => {
                throw Object.assign(new Error(refusal), { status: 404, code: 'CONFIRMATION_NOT_PENDING', message: refusal });
            },
        });
        const t: I18nContextValue['t'] = (key, vars) => {
            const template = defaultMessages.es[key] ?? defaultMessages.en[key];
            return template === undefined ? key : formatMessage(template, vars);
        };
        render(<I18nProvider value={{ locale: 'es', t }}><Conversation scope="runtime" /></I18nProvider>);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'aprobar límite 12' } });
        fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
        await screen.findByTestId('confirmation-region');
        fireEvent.click(screen.getByTestId('confirmation-confirm'));

        expect(await screen.findByText(NOT_PENDING.es)).toBeInTheDocument();
        expect(document.body.textContent).not.toContain(PENDING.id);
    });

    test('any other refused decision keeps the control, and a retry re-sends the same pending id', async () => {
        let calls = 0;
        const handle = await renderWithPending(async (input) => {
            calls += 1;
            if (calls === 1) throw Object.assign(new Error('upstream'), { status: 503, code: 'SERVICE_UNAVAILABLE' });
            return { success: true, message: `decided: ${input.decision}` };
        });
        fireEvent.click(screen.getByTestId('confirmation-confirm'));

        expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
        expect(screen.getByTestId('confirmation-region')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('confirmation-confirm'));
        await screen.findByText('decided: confirm');
        expect(handle.decidedWith.map((d) => d.id)).toEqual([PENDING.id, PENDING.id]);
        expect(screen.queryByTestId('confirmation-region')).toBeNull();
    });
});
