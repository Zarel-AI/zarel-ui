// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 (T022) [US4] — staleness re-stage + reload recovery.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher, type MockConversationFetcherHandle } from './mock-conversation-fetcher.js';
import {
    installMockChangesetFetcher,
    uninstallMockChangesetFetcher,
    DEFAULT_VIEW,
} from './mock-changeset-fetcher.js';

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

describe('<ChangesetRegion> — staleness (US4)', () => {
    test('a stale apply re-renders the region on the re-seeded changeset', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher({
            applyImpl: async () => ({ kind: 'stale', reseededChangesetId: 'cs-2', base: 'v6', message: 'stale' }),
        });
        cs.setView('cs-2', { ...DEFAULT_VIEW, id: 'cs-2', base: 'v6' });

        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'add a field' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        await screen.findByTestId('changeset-region');

        fireEvent.click(screen.getByTestId('changeset-apply'));
        await waitFor(() =>
            expect(screen.getByTestId('changeset-region').getAttribute('data-changeset-id')).toBe('cs-2'),
        );
        expect(screen.getByTestId('changeset-error')).toHaveTextContent('re-staged on v6');
    });
});

describe('<ChangesetRegion> — reload recovery (US4)', () => {
    test('initialChangesetId restores the region with no conversation', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        const cs = installMockChangesetFetcher();
        cs.setView('cs-9', { ...DEFAULT_VIEW, id: 'cs-9', base: 'v7' });

        render(<Conversation scope="contract" initialChangesetId="cs-9" />);
        const region = await screen.findByTestId('changeset-region');
        expect(region.getAttribute('data-changeset-id')).toBe('cs-9');
        expect(region).toHaveTextContent('v7');
    });

    test('a gone changeset clears and fires onChangesetChange(null)', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }] });
        const cs = installMockChangesetFetcher();
        cs.setView('cs-x', { gone: true });
        const changes: Array<string | null> = [];

        render(<Conversation scope="contract" initialChangesetId="cs-x" onChangesetChange={(id) => changes.push(id)} />);
        await waitFor(() => expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument());
        expect(changes).toContain(null);
    });
});
