// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// US3 — assistant-service selector: lists only usable services, preselects a
// default, and switching applies to the next message (the conversation continues).

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

describe('<Conversation> — service selector (US3)', () => {
    test('lists exactly the usable services, preselects the first, switch overrides the next send', async () => {
        const handle = installMockConversationFetcher({
            services: [
                { name: 'svc-a', label: 'Provider A' },
                { name: 'svc-b', label: 'Provider B' },
            ],
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        // default preselection
        const combobox = screen.getByRole('combobox');
        expect(combobox.textContent).toContain('svc-a');

        // open → exactly the two usable services, nothing else
        fireEvent.click(combobox);
        const options = screen.getAllByRole('option');
        expect(options).toHaveLength(2);
        expect(screen.getByRole('option', { name: 'Provider A' })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'Provider B' })).toBeInTheDocument();

        // switch to B, then send — the next turn rides svc-b; the conversation continues
        fireEvent.click(screen.getByRole('option', { name: 'Provider B' }));
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));

        await waitFor(() => expect(handle.sentWith).toHaveLength(1));
        expect(handle.sentWith[0].llmService).toBe('svc-b');
        expect(handle.createdWith[0].llmService).toBe('svc-b');
    });

    // The selector's first service is what it shows. Sent, it would name the service on every
    // turn, and a turn whose caller named its service is never moved off a provider that is out.
    test('nobody picked — the turn names no service, though the selector shows the first', async () => {
        const handle = installMockConversationFetcher({
            services: [{ name: 'svc-a', label: 'Provider A' }, { name: 'svc-b', label: 'Provider B' }],
        });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        expect(screen.getByRole('combobox').textContent).toContain('svc-a');

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));

        await waitFor(() => expect(handle.sentWith).toHaveLength(1));
        expect(handle.sentWith[0].llmService).toBeUndefined();
        expect(handle.createdWith[0].llmService).toBeUndefined();
    });

    test('single service — selector hidden, and the turn names no service', async () => {
        const handle = installMockConversationFetcher({ services: [{ name: 'only', label: 'Only' }] });
        render(<Conversation scope="runtime" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        expect(screen.queryByRole('combobox')).toBeNull();

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        await waitFor(() => expect(handle.sentWith).toHaveLength(1));
        expect(handle.sentWith[0].llmService).toBeUndefined();
    });
});
