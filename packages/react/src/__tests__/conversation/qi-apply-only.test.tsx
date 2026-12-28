// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 (T017) — QI-A GATE: a conversation turn NEVER mutates the contract. Sending a
// turn issues zero apply/discard calls; the region appears only from a staged
// changeset (never from a read).

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';
import { installMockChangesetFetcher, uninstallMockChangesetFetcher } from './mock-changeset-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
    uninstallMockChangesetFetcher();
});

async function send(text: string): Promise<void> {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

describe('QI-A — apply is the only contract-mutation path', () => {
    test('a staging turn reveals the region but performs ZERO apply/discard', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async (i) => ({ success: true, message: `staged: ${i.message}`, changesetId: 'cs-1' }),
        });
        const cs = installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await send('add a field');
        await screen.findByTestId('changeset-region');

        // The turn staged a changeset (region visible) but mutated nothing.
        expect(cs.applyCalls).toHaveLength(0);
        expect(cs.discardCalls).toHaveLength(0);
    });

    test('a read turn never produces a changeset region', async () => {
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async (i) => ({ success: true, message: `answer: ${i.message}` }),
        });
        const cs = installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await send('what entities do I have?');
        await screen.findByText(/^answer:/);
        expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument();
        expect(cs.getCalls).toHaveLength(0);
        expect(cs.applyCalls).toHaveLength(0);
    });
});
