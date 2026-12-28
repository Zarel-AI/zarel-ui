// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 (T014) [US2] — the pinned changeset region: appears only on a staged
// changeset, evolves as one object, and exposes the YAML.

import { useState } from 'react';
import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import type { I18nContextValue } from '../../i18n/i18n-context.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher, type MockConversationFetcherHandle } from './mock-conversation-fetcher.js';
import { installMockChangesetFetcher, uninstallMockChangesetFetcher, DEFAULT_VIEW } from './mock-changeset-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
    uninstallMockChangesetFetcher();
});

function stagingConversation(changesetId = 'cs-1'): MockConversationFetcherHandle {
    return installMockConversationFetcher({
        services: [{ name: 'svc-a', label: 'A' }],
        sendImpl: async (i) => ({ success: true, message: `staged: ${i.message}`, changesetId }),
    });
}
async function send(text: string): Promise<void> {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

describe('<ChangesetRegion> — display (US2)', () => {
    test('a staging turn reveals the region with the delta + base', async () => {
        stagingConversation();
        installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await send('add an optional tier field to clients');
        const region = await screen.findByTestId('changeset-region');
        expect(region).toBeInTheDocument();
        expect(region.getAttribute('data-changeset-id')).toBe('cs-1');
        expect(screen.getByTestId('changeset-changes')).toHaveTextContent('clients.tier string');
        expect(region).toHaveTextContent('v5');
    });

    test('two staging turns keep ONE region AND refresh its delta (same changeset, FR-008)', async () => {
        stagingConversation('cs-1');
        const cs = installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());

        await send('add a tier field');
        await screen.findByTestId('changeset-region');
        expect(screen.getByTestId('changeset-changes')).toHaveTextContent('clients.tier string');

        // the second turn re-stages into the SAME changeset id — the region must
        // refetch and show the cumulative delta, not the stale first-turn content.
        cs.setView('cs-1', {
            ...DEFAULT_VIEW,
            delta: { kind: 'changes', changes: [{ kind: 'modify', label: 'clients.tier string required' }] },
        });
        await send('make it required');
        await waitFor(() => expect(screen.getAllByTestId('changeset-region')).toHaveLength(1));
        await waitFor(() => expect(screen.getByTestId('changeset-changes')).toHaveTextContent('clients.tier string required'));
    });

    test('YAML disclosure shows the raw draft', async () => {
        stagingConversation();
        installMockChangesetFetcher();
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('add a field');
        await screen.findByTestId('changeset-region');

        expect(screen.queryByTestId('changeset-yaml')).not.toBeInTheDocument();
        fireEvent.click(screen.getByTestId('changeset-yaml-toggle'));
        expect(await screen.findByTestId('changeset-yaml')).toHaveTextContent('name: clients');
    });
});

// Measured in the Dashboard: the region re-read its changeset on every render, 104 reads
// in two minutes until nginx answered 503, and showed "0 changes" for a changeset whose preview
// had been refused.
describe('<ChangesetRegion> — one read per stage, and a delta it could not read is said', () => {
    const hostT: I18nContextValue['t'] = (key) => key;

    /** A host whose i18n value is a fresh object on every render, as an unmemoized host passes it. */
    function Host(): React.JSX.Element {
        const [renders, setRenders] = useState(0);
        return (
            <>
                <button type="button" onClick={() => setRenders((n) => n + 1)}>rerender {renders}</button>
                <I18nProvider value={{ locale: 'en', t: hostT }}>
                    <Conversation scope="contract" />
                </I18nProvider>
            </>
        );
    }

    test('reads the changeset once per stage, however often the host re-renders', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher();
        render(<Host />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('add a field');
        await screen.findByTestId('changeset-changes');

        for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: /^rerender/ }));
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(cs.getCalls).toEqual(['cs-1']);
    });

    test('an unavailable delta shows why, never a count, and offers no apply', async () => {
        stagingConversation();
        installMockChangesetFetcher({
            views: { 'cs-1': { ...DEFAULT_VIEW, delta: { kind: 'unavailable', message: 'field b: unknown type' } } },
        });
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('add a field');

        expect(await screen.findByTestId('changeset-delta-unavailable')).toHaveTextContent('field b: unknown type');
        expect(screen.queryByTestId('changeset-change-count')).not.toBeInTheDocument();
        expect(screen.queryByTestId('changeset-changes')).not.toBeInTheDocument();
        expect(screen.getByTestId('changeset-apply')).toBeDisabled();
        expect(screen.getByTestId('changeset-discard')).not.toBeDisabled();
    });

    test('an empty delta is a count of zero, and can still be discarded', async () => {
        stagingConversation();
        installMockChangesetFetcher({ views: { 'cs-1': { ...DEFAULT_VIEW, delta: { kind: 'changes', changes: [] } } } });
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('add a field');

        expect(await screen.findByTestId('changeset-change-count')).toHaveTextContent(/^0 /);
        expect(screen.queryByTestId('changeset-delta-unavailable')).not.toBeInTheDocument();
    });

    test('a failed first read is said, is not retried on its own, and Retry reads again', async () => {
        stagingConversation();
        let fail = true;
        const cs = installMockChangesetFetcher({
            getImpl: async (id) => {
                if (fail) throw new Error('503');
                return { ...DEFAULT_VIEW, id };
            },
        });
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('add a field');

        expect(await screen.findByTestId('changeset-load-error')).toBeInTheDocument();
        expect(screen.queryByTestId('changeset-change-count')).not.toBeInTheDocument();
        expect(screen.queryByTestId('changeset-apply')).not.toBeInTheDocument();
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(cs.getCalls).toEqual(['cs-1']);

        fail = false;
        fireEvent.click(screen.getByTestId('changeset-retry'));
        expect(await screen.findByTestId('changeset-changes')).toHaveTextContent('clients.tier string');
        expect(screen.queryByTestId('changeset-load-error')).not.toBeInTheDocument();
        expect(cs.getCalls).toEqual(['cs-1', 'cs-1']);
    });

    test('a re-stage into the same id offers no apply over the previous view until its read succeeds', async () => {
        stagingConversation('cs-1');
        let reads = 0;
        let release: () => void = () => {};
        const second = new Promise<void>((resolve) => { release = resolve; });
        installMockChangesetFetcher({
            getImpl: async (id) => {
                reads += 1;
                if (reads === 1) return { ...DEFAULT_VIEW, id };
                await second;
                throw new Error('503');
            },
        });
        render(<Conversation scope="contract" />);
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        await send('add a field');
        await waitFor(() => expect(screen.getByTestId('changeset-apply')).not.toBeDisabled());

        await send('make it required');
        // The second read has not settled: the view on screen is the first turn's.
        await waitFor(() => expect(screen.getByTestId('changeset-apply')).toBeDisabled());
        release();
        expect(await screen.findByTestId('changeset-load-error')).toBeInTheDocument();
        expect(screen.getByTestId('changeset-apply')).toBeDisabled();
    });
});
