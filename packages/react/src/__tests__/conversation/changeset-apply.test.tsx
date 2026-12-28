// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 (T018) [US3] — Confirm & Apply / Discard out of band.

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
async function stageOne(): Promise<void> {
    render(<Conversation scope="contract" />);
    await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'add a field' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByTestId('changeset-region');
}

describe('<ChangesetRegion> — apply/discard (US3)', () => {
    test('Confirm & Apply applies with the base, clears the region, records a system turn', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher({ applyImpl: async () => ({ kind: 'applied', appliedVersion: 6 }) });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-apply'));
        await waitFor(() => expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument());
        expect(cs.applyCalls).toEqual([{ id: 'cs-1', base: 'v5' }]);
        expect(screen.getByText(/Applied as v6/)).toBeInTheDocument();
    });

    test('Discard clears the region without applying', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher();
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-discard'));
        await waitFor(() => expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument());
        expect(cs.discardCalls).toEqual(['cs-1']);
        expect(cs.applyCalls).toHaveLength(0);
    });

    test('a rejected apply (422 empty/invalid) shows a non-destructive inline error, region stays', async () => {
        stagingConversation();
        installMockChangesetFetcher({ applyImpl: async () => ({ kind: 'rejected', message: 'Changeset has no staged changes.' }) });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-apply'));
        expect(await screen.findByTestId('changeset-error')).toHaveTextContent('no staged changes');
        expect(screen.getByTestId('changeset-region')).toBeInTheDocument();
    });

    test('a gone apply (already applied/discarded elsewhere) clears the region', async () => {
        stagingConversation();
        installMockChangesetFetcher({ applyImpl: async () => ({ kind: 'gone' }) });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-apply'));
        await waitFor(() => expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument());
    });
});
