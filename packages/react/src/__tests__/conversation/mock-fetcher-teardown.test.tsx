// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The teardown contract every conversation test depends on, pinned so it cannot
// regress silently. Twelve test files call `uninstallMockConversationFetcher()`
// from an `afterEach`; none of them can see the ordering hazard it defuses.

import { test, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { getDefaultConversationFetcher } from '../../conversation/conversation-fetcher.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

test('uninstall unmounts the tree BEFORE it removes the fetcher', async () => {
    installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
    render(<Conversation scope="runtime" />);
    await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

    expect(document.body.innerHTML).not.toBe('');
    expect(getDefaultConversationFetcher()).toBeDefined();

    uninstallMockConversationFetcher();

    // The order is the assertion. Leave a tree mounted past this point and React 19
    // can still flush the provider's pending SSE liveness effect during the unmount
    // that follows — `requireDefaultConversationFetcher()` on a fetcher already gone.
    expect(document.body.innerHTML).toBe('');
    expect(getDefaultConversationFetcher()).toBeUndefined();
});
