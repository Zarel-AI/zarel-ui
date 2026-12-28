// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// QI-004 gate — explicit session creation + immutable scope.
//
// Behavioral: a conversation is created ONLY through fetcher.createSession (no
// lazy/implicit path), and no send payload ever carries a `scope` — a service
// change is the only per-message override. Structural: the provider source maps
// the send to a service-only override.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ConversationProvider } from '../../conversation/conversation-provider.js';
import { useConversation } from '../../conversation/use-conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

function Harness(): React.JSX.Element {
    const { selectService, send, status } = useConversation();
    return (
        <div>
            <span data-testid="status">{status}</span>
            <button type="button" onClick={() => selectService('svc-b')}>
                pick-b
            </button>
            <button type="button" onClick={() => void send('hi')}>
                do-send
            </button>
        </div>
    );
}

describe('QI-004 — explicit session + immutable scope', () => {
    test('one explicit create; service-change overrides service only, never scope', async () => {
        const handle = installMockConversationFetcher({
            services: [
                { name: 'svc-a', label: 'A' },
                { name: 'svc-b', label: 'B' },
            ],
        });
        render(
            <ConversationProvider scope="runtime">
                <Harness />
            </ConversationProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));

        fireEvent.click(screen.getByRole('button', { name: 'do-send' }));
        await waitFor(() => expect(handle.sentWith).toHaveLength(1));

        fireEvent.click(screen.getByRole('button', { name: 'pick-b' }));
        fireEvent.click(screen.getByRole('button', { name: 'do-send' }));
        await waitFor(() => expect(handle.sentWith).toHaveLength(2));

        // exactly one explicit session creation (no lazy/implicit path)
        expect(handle.createdWith).toHaveLength(1);
        expect(handle.createdWith[0].scope).toBe('runtime');

        // service override flows once a person picks one; scope NEVER appears in a send payload
        expect(handle.sentWith[0].llmService).toBeUndefined();
        expect(handle.sentWith[1].llmService).toBe('svc-b');
        for (const sent of handle.sentWith) {
            expect(Object.prototype.hasOwnProperty.call(sent, 'scope')).toBe(false);
        }
    });

    test('structural — the provider never threads scope into a sendTurn payload', () => {
        const src = readFileSync(resolve(__dirname, '../../conversation/conversation-provider.tsx'), 'utf8');
        // The only sendTurn call passes sessionKey/message/llmService — assert no
        // `scope` token rides the sendTurn call object.
        const sendCall = src.slice(src.indexOf('fetcher.sendTurn('));
        const objEnd = sendCall.indexOf('});');
        const sendObj = sendCall.slice(0, objEnd);
        expect(sendObj).not.toMatch(/\bscope\b/);
        // and creation goes through the explicit createSession path
        expect(src).toMatch(/fetcher\.createSession\(/);
    });
});
