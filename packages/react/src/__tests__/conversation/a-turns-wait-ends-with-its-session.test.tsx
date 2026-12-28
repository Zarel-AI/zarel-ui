// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A turn answered `202` is waited for until it settles, and a host selects another session by
// mounting the conversation again. The wait the turn's call was handed ends when the conversation it
// was asked in goes, so a reply that settles later is never put into the one shown then.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ConversationProvider } from '../../conversation/conversation-provider.js';
import { useConversation } from '../../conversation/use-conversation.js';
import type { ConversationSessionRef } from '../../conversation/types.js';
import { requireDefaultConversationFetcher } from '../../conversation/conversation-fetcher.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

function Harness(): React.JSX.Element {
    const { send, status } = useConversation();
    return (
        <div>
            <span data-testid="status">{status}</span>
            <button type="button" onClick={() => void send('hi')}>do-send</button>
        </div>
    );
}

describe('a turn\'s wait ends with its session', () => {
    test('the wait a turn is handed aborts when the conversation it was asked in unmounts', async () => {
        const handle = installMockConversationFetcher({
            // A turn that is still being worked: its call answers only once its wait is aborted.
            sendImpl: (input) => new Promise((_resolve, reject) => {
                const { signal } = input;
                signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
            }),
        });
        const view = render(
            <ConversationProvider scope="runtime" sessionKey="sess-a">
                <Harness />
            </ConversationProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
        fireEvent.click(screen.getByRole('button', { name: 'do-send' }));
        await waitFor(() => expect(handle.signals).toHaveLength(1));
        expect(handle.signals[0]?.aborted).toBe(false);

        view.unmount();

        expect(handle.signals[0]?.aborted).toBe(true);
    });

    test('a conversation left while its first turn creates its session aborts that turn\'s wait as well', async () => {
        let created: (ref: { sessionKey: string; scope: 'runtime' }) => void = () => {};
        const handle = installMockConversationFetcher({
            sendImpl: (input) => new Promise((_resolve, reject) => {
                const { signal } = input;
                if (signal.aborted) reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
                signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
            }),
        });
        requireDefaultConversationFetcher().createSession = (): Promise<ConversationSessionRef> => new Promise((resolve) => { created = resolve; });
        const view = render(
            <ConversationProvider scope="runtime">
                <Harness />
            </ConversationProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
        fireEvent.click(screen.getByRole('button', { name: 'do-send' }));
        view.unmount();
        created({ sessionKey: 'sess-new', scope: 'runtime' });
        await waitFor(() => expect(handle.signals).toHaveLength(1));
        expect(handle.signals[0]?.aborted).toBe(true);
    });

    test('control: a turn that settles while its conversation stays is shown, its wait never aborted', async () => {
        const handle = installMockConversationFetcher();
        render(
            <ConversationProvider scope="runtime" sessionKey="sess-a">
                <Harness />
            </ConversationProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
        fireEvent.click(screen.getByRole('button', { name: 'do-send' }));
        await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
        expect(handle.signals).toHaveLength(1);
        expect(handle.signals[0]?.aborted).toBe(false);
    });
});
