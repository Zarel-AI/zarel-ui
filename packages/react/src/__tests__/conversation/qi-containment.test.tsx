// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// QI-006 gate — born I5-contained: the root bounds + hides overflow, the history
// pane is the ONLY internal scroller, the composer sits outside that scroller.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

describe('QI-006 — I5 containment', () => {
    test('root contains overflow; only the history pane scrolls', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByTestId('conversation-root')).toBeInTheDocument());

        const root = screen.getByTestId('conversation-root');
        expect(root.className).toContain('overflow-hidden');
        expect(root.className).toContain('flex-col');
        expect(root.className).toContain('h-full');

        const history = screen.getByTestId('conversation-history');
        expect(history.className).toContain('overflow-y-auto');
        expect(history.className).toContain('flex-1');

        // the composer is a sibling of the history pane, not inside the scroller
        const composer = screen.getByTestId('conversation-composer');
        expect(history.contains(composer)).toBe(false);
        expect(root.contains(composer)).toBe(true);
    });
});
