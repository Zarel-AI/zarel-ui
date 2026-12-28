// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// ADR-0152 D4: a turn whose call to a person-run server was refused because the person has not
// connected to it offers the connection. The region renders one Connect control per server the turn
// named; Connect starts the person's own connection and sends the browser to the consent page, and
// only to an `https:` one. Every answered turn replaces what it offers.

import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import {
    installMockConversationFetcher,
    uninstallMockConversationFetcher,
    type MockConversationFetcherConfig,
    type MockConversationFetcherHandle,
} from './mock-conversation-fetcher.js';

const assign = vi.fn<(url: string) => void>();

afterEach(() => {
    uninstallMockConversationFetcher();
    vi.unstubAllGlobals();
    assign.mockReset();
});

async function typeAndSend(text: string): Promise<void> {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

async function renderNeedingConnection(
    startConnectionImpl?: MockConversationFetcherConfig['startConnectionImpl'],
): Promise<MockConversationFetcherHandle> {
    vi.stubGlobal('location', { ...window.location, assign });
    let sends = 0;
    const handle = installMockConversationFetcher({
        services: [{ name: 'svc-a', label: 'A' }],
        // The first turn is refused for want of a connection; any later one is answered plainly.
        sendImpl: async (input) => {
            sends += 1;
            return sends === 1
                ? { success: false, message: 'Nothing was sent to `crm`.', connectionsRequired: [{ namespace: 'crm' }] }
                : { success: true, message: `echo: ${input.message}` };
        },
        ...(startConnectionImpl !== undefined ? { startConnectionImpl } : {}),
    });
    render(<Conversation scope="runtime" />);
    await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
    await typeAndSend('my balance');
    await screen.findByTestId('connection-region');
    return handle;
}

describe('<Conversation> — a server the person must connect to is offered, not described', () => {
    test('no region renders when the turn named no server', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await typeAndSend('hello');
        await screen.findByText('echo: hello');
        expect(screen.queryByTestId('connection-region')).toBeNull();
    });

    test('Connect starts the person\'s connection to the named server and sends the browser to consent', async () => {
        const handle = await renderNeedingConnection();
        expect(screen.getByTestId('connection-region')).toHaveTextContent('crm');

        fireEvent.click(screen.getByTestId('connection-connect-crm'));

        await waitFor(() => expect(assign).toHaveBeenCalledWith('https://as.example/authorize?ns=crm'));
        expect(handle.connectionsStarted).toEqual(['crm']);
    });

    test('a consent URL that is not https: is never navigated to, and the thread says the start failed', async () => {
        await renderNeedingConnection(async () => ({ authorizationUrl: 'javascript:alert(1)' }));

        fireEvent.click(screen.getByTestId('connection-connect-crm'));

        await screen.findByText('The connection could not be started. Please try again.');
        expect(assign).not.toHaveBeenCalled();
    });

    test('a refused start puts the server\'s own words in the thread and navigates nowhere', async () => {
        await renderNeedingConnection(async () => {
            throw Object.assign(new Error('x'), { status: 409, code: 'NOT_CONNECTABLE', reason: 'crm is not a server you connect to.' });
        });

        fireEvent.click(screen.getByTestId('connection-connect-crm'));

        await screen.findByText('crm is not a server you connect to.');
        expect(assign).not.toHaveBeenCalled();
    });

    test('a start carried out whose answer was lost reads as one to start again, never the server\'s words', async () => {
        await renderNeedingConnection(async () => {
            throw Object.assign(new Error('x'), { status: 409, code: 'idempotent_write_answer_not_repeatable', reason: 'send a new request under a new key' });
        });

        fireEvent.click(screen.getByTestId('connection-connect-crm'));

        await screen.findByText('The connection could not be started. Please try again.');
        expect(screen.queryByText('send a new request under a new key')).toBeNull();
        expect(assign).not.toHaveBeenCalled();
        await waitFor(() => expect(screen.getByTestId('connection-connect-crm')).not.toBeDisabled());
    });

    test('a second click while the first start is in flight starts nothing', async () => {
        let release: (v: { authorizationUrl: string }) => void = () => undefined;
        const handle = await renderNeedingConnection(() => new Promise((resolve) => { release = resolve; }));
        fireEvent.click(screen.getByTestId('connection-connect-crm'));
        fireEvent.click(screen.getByTestId('connection-connect-crm'));
        await waitFor(() => expect(screen.getByTestId('connection-connect-crm')).toBeDisabled());
        release({ authorizationUrl: 'https://as.example/authorize' });
        await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
        expect(handle.connectionsStarted).toEqual(['crm']);
    });

    test('the next answered turn replaces what was offered', async () => {
        await renderNeedingConnection();
        await typeAndSend('something else');
        await screen.findByText('echo: something else');
        expect(screen.queryByTestId('connection-region')).toBeNull();
    });
});
