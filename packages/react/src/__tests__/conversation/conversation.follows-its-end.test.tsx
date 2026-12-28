// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The history follows its end. It is the one scroller of the conversation, and it never moved: on a
// phone held upright the second exchange already ran past the screen, every newer turn arrived out
// of view, and the confirmation region, which takes height below the history, covered the reply
// stating what was being confirmed. A reader who scrolled up to read an earlier turn stays there.
//
// jsdom lays nothing out, so the pane's geometry is set by hand: `scrollHeight` grows with the turns
// rendered, and `clientHeight` is a phone's history pane.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

const PANE = 300;
const PER_TURN = 200;

/** The history pane, measured as a phone would: its height fixed, its content one block per turn. */
function measured(): HTMLElement {
    const pane = screen.getByTestId('conversation-history');
    Object.defineProperty(pane, 'clientHeight', { configurable: true, get: () => PANE });
    Object.defineProperty(pane, 'scrollHeight', { configurable: true, get: () => pane.querySelectorAll('li').length * PER_TURN });
    return pane;
}

async function send(text: string): Promise<void> {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText(`echo: ${text}`);
}

describe('<Conversation> — the history follows its end', () => {
    test('a new turn past the pane is scrolled into view', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        const pane = measured();

        await send('first');
        await send('second');

        await waitFor(() => expect(pane.scrollTop).toBe(pane.scrollHeight));
        expect(pane.scrollHeight).toBeGreaterThan(PANE);
    });

    test('a reader who scrolled up to an earlier turn is left there when the next one arrives', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        const pane = measured();
        await send('first');
        await send('second');

        pane.scrollTop = 0;
        fireEvent.scroll(pane);
        await send('third');

        expect(pane.scrollTop).toBe(0);
    });

    test('the confirmation region appearing below the history keeps the reply that asks in view', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async () => ({
                success: true,
                message: 'Nothing has been changed yet: this needs your confirmation first. Approve limit 12?',
                pendingConfirmation: { id: '6f9619ff-8b86-4011-b42d-00c04fc964ff', scope: 'action', prompt: 'Approve limit 12?' },
            }),
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        const pane = measured();

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'approve limit 12' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        await screen.findByTestId('confirmation-region');

        await waitFor(() => expect(pane.scrollTop).toBe(pane.scrollHeight));
    });
});
