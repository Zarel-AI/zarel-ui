// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A turn answered `202` settles, the stream announces the settled row, and only then does the
// host's wait answer. The reply is the server's row under `answerTurnNumber`, so it shows once.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import type { ConversationSendResult } from '../../conversation/types.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher, type MockConversationFetcherHandle } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

describe('a reply read once its turn settled', () => {
    test('shows once when the stream brought the settled row in before the wait answered', async () => {
        let release: (result: ConversationSendResult) => void = () => undefined;
        const handle: MockConversationFetcherHandle = installMockConversationFetcher({
            sendImpl: async () => await new Promise<ConversationSendResult>((resolve) => {
                release = resolve;
            }),
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        await waitFor(() => expect(handle.subscribeCount()).toBe(1));

        // The turn settled: the stream announces it and the reconcile shows the server's row.
        handle.setSessionTurns([
            { turnNumber: 1, role: 'user', content: 'hi' },
            { turnNumber: 2, role: 'assistant', content: 'settled reply' },
        ]);
        handle.emitTurn(2);
        expect(await screen.findByText('settled reply')).toBeInTheDocument();

        // Then the host's wait answers with the same reply, under the number the server keeps it.
        release({ success: true, message: 'settled reply', turnNumber: 1, answerTurnNumber: 2 });
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        expect(screen.getAllByText('settled reply')).toHaveLength(1);
    });

    test('control: a reply the stream has not brought in is shown, as the server\'s row', async () => {
        installMockConversationFetcher({
            sendImpl: async () => ({ success: true, message: 'only from the wait', turnNumber: 1, answerTurnNumber: 2 }),
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        expect(await screen.findByText('only from the wait')).toBeInTheDocument();
        expect(screen.getAllByText('only from the wait')).toHaveLength(1);
    });
});
