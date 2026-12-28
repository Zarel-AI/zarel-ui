// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A caller resumes a kept session key (the Dashboard's Admin conversation). A key that no longer opens for
// this reader (retired, erased, another person's: an opaque 404) must not strand the conversation in an error:
// it starts empty, tells the caller to forget the key, and the first send opens a new session.

import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

describe('a resumed session that is gone', () => {
    test('is forgotten by the caller and the first send opens a new session', async () => {
        const handle = installMockConversationFetcher({ getSessionError: Object.assign(new Error('not found'), { status: 404 }) });
        const onSessionGone = vi.fn();
        render(<Conversation scope="contract" sessionKey="stale-key" onSessionGone={onSessionGone} />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        expect(onSessionGone).toHaveBeenCalledWith('stale-key');

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        await waitFor(() => expect(handle.createdWith).toHaveLength(1));
        expect(handle.sentWith[0]?.sessionKey).toBe('sess-1');
    });
});
