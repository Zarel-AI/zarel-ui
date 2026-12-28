// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// US1 — converse: send/reply/history, create-on-first-send, resume, refusal as
// a normal turn, and inline-error (FR-007).

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

async function typeAndSend(text: string): Promise<void> {
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

describe('<Conversation> — converse (US1)', () => {
    test('first send creates a session then sends, history accumulates', async () => {
        const handle = installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('hello');

        await waitFor(() => expect(screen.getByText('echo: hello')).toBeInTheDocument());
        expect(screen.getByText('hello')).toBeInTheDocument();
        expect(handle.createdWith).toHaveLength(1);
        expect(handle.createdWith[0].scope).toBe('runtime');
        expect(handle.sentWith[0].sessionKey).toBe('sess-1');

        // follow-up reuses the same session (no second create)
        await typeAndSend('again');
        await waitFor(() => expect(screen.getByText('echo: again')).toBeInTheDocument());
        expect(handle.createdWith).toHaveLength(1);
        expect(handle.sentWith).toHaveLength(2);
        expect(handle.sentWith[1].sessionKey).toBe('sess-1');
    });

    test('a topic-gate refusal renders as a normal assistant turn (not an error)', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => ({ success: true, message: 'I can’t help with that request.' }),
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('give me investment advice');

        const turn = await screen.findByText('I can’t help with that request.');
        const li = turn.closest('li');
        expect(li?.getAttribute('data-role')).toBe('assistant');
        expect(li?.getAttribute('data-error')).toBeNull();
    });

    test('resume loads the prior turns of an existing session', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sessionTurns: [
                { turnNumber: 1, role: 'user', content: 'prev question' },
                { turnNumber: 2, role: 'assistant', content: 'prev answer' },
            ],
        });
        render(<Conversation scope="runtime" sessionKey="existing-key" />);

        expect(await screen.findByText('prev question')).toBeInTheDocument();
        expect(screen.getByText('prev answer')).toBeInTheDocument();
    });

    test('FR-007 — a success:false response renders an inline error turn, composer stays usable', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => ({ success: false, message: 'Validation failed', error: 'BAD' }),
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('do a thing');

        const turn = await screen.findByText('Validation failed');
        expect(turn.closest('li')?.getAttribute('data-error')).toBe('true');
        // composer remains usable (status 'error' ⇒ canSend true)
        expect(screen.getByRole('textbox')).not.toBeDisabled();
    });

    test('FR-007 — a client-only error turn survives an async SSE reconcile', async () => {
        const handle = installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => ({ success: false, message: 'No credential configured', error: 'NO_CREDENTIAL' }),
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('do a thing');
        await screen.findByText('No credential configured');
        await waitFor(() => expect(handle.subscribeCount()).toBe(1));

        // an out-of-band turn lands; the reconcile must NOT wipe the inline error
        handle.setSessionTurns([{ turnNumber: 1, role: 'user', content: 'do a thing' }]);
        handle.emitTurn(1);
        await waitFor(() => expect(screen.getByText('do a thing')).toBeInTheDocument());
        expect(screen.getByText('No credential configured')).toBeInTheDocument();
    });

    test('a 5xx keeps the generic message AND names its request id', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => {
                throw Object.assign(new Error('relation "runtime.records" does not exist'), {
                    status: 500,
                    code: 'INTERNAL_ERROR',
                    requestId: 'req-5xx-correlates',
                });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('do a thing');

        // The server's words name a table; they stay server-side.
        expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
        expect(screen.queryByText(/runtime\.records/)).toBeNull();
        expect(screen.getByText('Reference: req-5xx-correlates')).toBeInTheDocument();
    });

    test('a 5xx that carries no request id shows the generic message alone', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            // An nginx 502 never reached the app, so no log line holds an id for it.
            sendImpl: async () => {
                throw Object.assign(new Error('HTTP 502: Bad Gateway'), { status: 502, code: 'UNKNOWN' });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('do a thing');

        expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
        expect(screen.queryByText(/^Reference: /)).toBeNull();
    });

    test('a 4xx shows the server’s own words and NO request id', async () => {
        // The half that would pass if the id were attached to every error turn. A 4xx says
        // what the caller did wrong; they have the answer, and a correlation id is clutter.
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => {
                throw Object.assign(new Error('The Zarel API refused the request'), {
                    reason: 'session_key is assigned by the server; do not send one',
                    status: 400,
                    code: 'INVALID_SCOPE',
                    requestId: 'req-4xx-not-shown',
                });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('do a thing');

        expect(await screen.findByText('session_key is assigned by the server; do not send one')).toBeInTheDocument();
        expect(screen.queryByText(/req-4xx-not-shown/)).toBeNull();
    });

    test('a tenant with no AI provider key for the turn\'s model says so, and where its owner adds one, never the server’s words', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => {
                throw Object.assign(new Error('The Zarel API refused the request'), {
                    reason: 'No credential configured for LLM service primary',
                    status: 412,
                    code: 'NO_CREDENTIAL_CONFIGURED',
                    requestId: 'req-412',
                });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('hello');

        expect(await screen.findByText('This app has no AI provider key for the model this conversation uses, so it cannot answer. Its owner adds one on the app\'s Dashboard, under AI providers.')).toBeInTheDocument();
        expect(screen.queryByText(/No credential configured/)).toBeNull();
        expect(screen.queryByText(/req-412/)).toBeNull();
    });

    test('a turn no service answered asks the person to send it again, in their language, never the server’s words', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => {
                throw Object.assign(new Error('The Zarel API refused the request'), {
                    reason: 'No LLM service of the turn answered its call',
                    status: 503,
                    code: 'NO_LLM_SERVICE_ANSWERED',
                    requestId: 'req-503',
                });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('hello');

        expect(await screen.findByText('The assistant could not answer this time. Please send your message again.')).toBeInTheDocument();
        expect(screen.queryByText(/No LLM service/)).toBeNull();
        expect(screen.queryByText(/req-503/)).toBeNull();
    });

    test('a turn that compiled no intent says nothing was changed, in their language, never the server’s words', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => {
                throw Object.assign(new Error('The Zarel API refused the request'), {
                    reason: 'The turn\'s message compiled to no intent',
                    status: 502,
                    code: 'INTENT_NOT_COMPILED',
                    requestId: 'req-502',
                });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('hello');

        expect(await screen.findByText('The assistant could not turn your message into an action, and nothing was changed. Send it again or say it another way.')).toBeInTheDocument();
        expect(screen.queryByText(/compiled to no intent/)).toBeNull();
        expect(screen.queryByText(/req-502/)).toBeNull();
    });

    test('an unreadable credential keeps the server’s words: its remedy is not adding a key', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => {
                throw Object.assign(new Error('The Zarel API refused the request'), {
                    reason: 'The stored credential cannot be read; set it again',
                    status: 412,
                    code: 'CREDENTIAL_UNREADABLE',
                });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('hello');

        expect(await screen.findByText('The stored credential cannot be read; set it again')).toBeInTheDocument();
    });

    test('a transport failure shows the generic message and no request id', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            // No status, no code — the call never reached a server, so it correlates with nothing.
            sendImpl: async () => {
                throw Object.assign(new Error('fetch failed'), { requestId: 'req-never-sent' });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('do a thing');

        expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
        expect(screen.queryByText(/req-never-sent/)).toBeNull();
    });

    test('FR-007 — a thrown 4xx (SESSION_NOT_FOUND) maps to the session-gone message', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => {
                throw Object.assign(new Error('gone'), { code: 'SESSION_NOT_FOUND' });
            },
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await typeAndSend('continue');

        expect(await screen.findByText('This conversation is no longer available.')).toBeInTheDocument();
        expect(screen.getByRole('textbox')).not.toBeDisabled();
    });
});
