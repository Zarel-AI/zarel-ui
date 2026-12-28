// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// QI-003 gate — zero-services ⇒ no-permission, server-authoritative.
//
// The composer is enabled iff the permission-filtered usable-service list is
// non-empty. An empty list always yields the disabled no-permission state and
// blocks send. Archetypes are modeled by the mock service list:
//   full     → many services        → enabled
//   owner    → exactly one service   → enabled
//   no-access/zero-services → []     → disabled no-permission

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

describe('QI-003 — zero-services no-permission', () => {
    test('zero services ⇒ disabled composer + no-permission message, cannot send', async () => {
        const handle = installMockConversationFetcher({ services: [] });
        render(<Conversation scope="runtime" />);

        await waitFor(() => expect(screen.getByTestId('conversation-no-permission')).toBeInTheDocument());
        expect(screen.getByRole('textbox')).toBeDisabled();
        // It says what is missing and who can give it, not only that nothing answers.
        expect(screen.getByText('No assistant is available to you here. None of your roles may use an assistant in this app. Whoever administers it grants that in the app\'s contract.')).toBeInTheDocument();
        // there is no enabled Send affordance and no session was created
        expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
        expect(handle.createdWith).toHaveLength(0);
    });

    test('owner archetype — exactly one usable service ⇒ composer enabled', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        expect(screen.queryByTestId('conversation-no-permission')).toBeNull();
    });

    test('full archetype — many usable services ⇒ composer enabled', async () => {
        installMockConversationFetcher({
            services: [
                { name: 'svc-a', label: 'A' },
                { name: 'svc-b', label: 'B' },
            ],
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        expect(screen.queryByTestId('conversation-no-permission')).toBeNull();
    });
});
