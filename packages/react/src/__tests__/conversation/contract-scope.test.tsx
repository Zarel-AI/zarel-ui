// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 (T008) [US1] — Admin (contract) scope conversation parity + no-permission.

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

describe('<Conversation> — contract scope (US1)', () => {
    test('runtime scope never renders a changeset region, even with a changeset fetcher + a changesetId', async () => {
        // QI-A defense-in-depth: the library scope-gates the changeset to
        // contract — a runtime send that (hypothetically) returned a changesetId
        // with a registered fetcher must still surface NO authoring region.
        installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            sendImpl: async (i) => ({ success: true, message: `echo: ${i.message}`, changesetId: 'cs-1' }),
        });
        installMockChangesetFetcher();
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('hello');
        await screen.findByText('echo: hello');
        expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument();
    });

    test('admin scope: a read turn renders the reply synchronously, no region', async () => {
        const handle = installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'A' }],
            // a read turn stages nothing → no changeset_id
            sendImpl: async (i) => ({ success: true, message: `answer: ${i.message}` }),
        });
        installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await send('what entities do I have?');
        await screen.findByText('answer: what entities do I have?');
        expect(handle.createdWith[0].scope).toBe('contract');
        expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument();
    });

    test('admin scope with no usable services shows the no-permission affordance', async () => {
        installMockConversationFetcher({ services: [] });
        installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        expect(await screen.findByTestId('conversation-no-permission')).toBeInTheDocument();
    });
});
