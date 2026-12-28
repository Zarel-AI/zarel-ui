// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 (T021) — QI-C GATE: human consent is out of band. Apply is reachable
// ONLY from the <ChangesetRegion> control (carrying its base); no conversational
// input path can reach apply — typing "yes apply it" applies nothing.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher, type MockConversationFetcherHandle } from './mock-conversation-fetcher.js';
import { installMockChangesetFetcher, uninstallMockChangesetFetcher } from './mock-changeset-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
    uninstallMockChangesetFetcher();
});

function stagingConversation(): MockConversationFetcherHandle {
    return installMockConversationFetcher({
        services: [{ name: 'svc-a', label: 'A' }],
        sendImpl: async (i) => ({ success: true, message: `staged: ${i.message}`, changesetId: 'cs-1' }),
    });
}
async function send(text: string): Promise<void> {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

describe('QI-C — out-of-band human consent', () => {
    test('typing "yes apply it" sends a turn but applies nothing', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await send('add a field');
        await screen.findByTestId('changeset-region');

        await send('yes apply it'); // a conversation message — must NOT apply
        await screen.findByText('staged: yes apply it');
        expect(cs.applyCalls).toHaveLength(0);
    });

    test('apply happens only via the region control and carries the base', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('add a field');
        await screen.findByTestId('changeset-region');

        fireEvent.click(screen.getByTestId('changeset-apply'));
        await waitFor(() => expect(cs.applyCalls).toEqual([{ id: 'cs-1', base: 'v5' }]));
    });
});
