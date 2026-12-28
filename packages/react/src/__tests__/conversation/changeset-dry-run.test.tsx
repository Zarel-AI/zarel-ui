// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A changeset's dry run from the region: replay the staged draft over past traffic, read
// its report, then send it for approval, without opening the YAML. A replay holds the tenant's one
// dry-run slot, so one whose draft the region no longer shows is let go of.
//
// The report is read again on the region's scheduler, and every case here drives it by hand: no case
// waits on the wall clock, so none depends on how loaded the machine is.

import { describe, test, expect, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { DRY_RUN_POLL_MS, DRY_RUN_WINDOW_DAYS } from '../../conversation/changeset-region.js';
import type { DryRunView } from '../../conversation/types.js';
import { createManualScheduler, type ManualScheduler } from '../../scheduler/index.js';
import { testWrapper } from '../test-wrapper.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';
import { installMockChangesetFetcher, uninstallMockChangesetFetcher } from './mock-changeset-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
    uninstallMockChangesetFetcher();
});

const RUNNING: DryRunView = { status: 'running', processed: 3, total: 10 };
const COMPLETED: DryRunView = {
    status: 'completed',
    sessionsEvaluated: 10,
    outcomesChanged: 2,
    outcomesUnchanged: 7,
    notJudged: 1,
    writesNotReplayed: 1,
    additionalApprovalsPerMonth: 4,
};

function stagingConversation(): void {
    installMockConversationFetcher({
        services: [{ name: 'svc-a', label: 'A' }],
        sendImpl: async (i) => ({ success: true, message: `staged: ${i.message}`, changesetId: 'cs-1' }),
    });
}

async function send(message: string): Promise<void> {
    await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
    fireEvent.change(screen.getByRole('textbox'), { target: { value: message } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

let scheduler: ManualScheduler;

async function stageOne(): Promise<void> {
    scheduler = createManualScheduler();
    render(<Conversation scope="contract" />, { wrapper: testWrapper(scheduler) });
    await send('no more than 10 withdrawals a day');
    await screen.findByTestId('changeset-apply');
}

/** Waits for the region to arm its next read, then moves its time forward by `ms`. */
async function advanceOnceArmed(ms: number): Promise<void> {
    await waitFor(() => expect(scheduler.pending()).toBe(1));
    await act(async () => { scheduler.advance(ms); });
}

describe('<ChangesetRegion> — dry run', () => {
    test('replays the staged changeset, shows its report, and the same changeset then goes for approval', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher({
            reports: [RUNNING, COMPLETED],
            applyImpl: async () => ({ kind: 'proposed', publicationId: 'pub-1' }),
        });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-dry-run'));
        // The first read goes at once; nothing is read before the region's time moves.
        await waitFor(() => expect(scheduler.pending()).toBe(1));
        expect(cs.reportCalls).toEqual([]);
        await advanceOnceArmed(0);

        expect(await screen.findByText(/3 of 10/)).toBeInTheDocument();
        expect(cs.dryRunCalls).toEqual([{ id: 'cs-1', days: DRY_RUN_WINDOW_DAYS }]);
        // One replay at a time.
        expect(screen.getByTestId('changeset-dry-run')).toBeDisabled();

        // A running replay is read again at the region's pace, and not before.
        await advanceOnceArmed(DRY_RUN_POLL_MS - 1);
        expect(cs.reportCalls).toEqual(['rep_1']);
        await act(async () => { scheduler.advance(1); });

        const counts = await screen.findByTestId('changeset-dry-run-counts');
        expect(counts).toHaveTextContent('Past conversations replayed: 10');
        expect(counts).toHaveTextContent('Outcomes this change would have changed: 2');
        expect(counts).toHaveTextContent('Past conversations that could not be judged: 1');
        expect(counts).toHaveTextContent('Extra approvals a month: about 4');
        expect(cs.reportCalls).toEqual(['rep_1', 'rep_1']);
        // A settled report is read no more.
        expect(scheduler.pending()).toBe(0);
        expect(screen.getByTestId('changeset-dry-run')).not.toBeDisabled();
        // A dry run applies nothing, and a settled one holds no slot to let go of.
        expect(cs.applyCalls).toHaveLength(0);

        fireEvent.click(screen.getByTestId('changeset-apply'));
        await waitFor(() => expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument());
        expect(screen.getByText(/Waiting for approval as publication pub-1/)).toBeInTheDocument();
        expect(cs.cancelCalls).toEqual([]);
    });

    test('a turn that re-stages the changeset drops the report and lets go of the replay still running', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher({ reports: [RUNNING] });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-dry-run'));
        await advanceOnceArmed(0);
        await screen.findByText(/3 of 10/);

        await send('and no more than 500000 a day');
        await waitFor(() => expect(cs.cancelCalls).toEqual(['rep_1']));
        await waitFor(() => expect(screen.queryByTestId('changeset-dry-run-report')).not.toBeInTheDocument());
        // Its next read is let go of with it.
        expect(scheduler.pending()).toBe(0);
    });

    test('discarding the changeset lets go of its running replay', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher({ reports: [RUNNING] });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-dry-run'));
        await advanceOnceArmed(0);
        await screen.findByText(/3 of 10/);
        fireEvent.click(screen.getByTestId('changeset-discard'));

        await waitFor(() => expect(screen.queryByTestId('changeset-region')).not.toBeInTheDocument());
        // The region leaves the DOM when the render commits; the cancel is its effect cleanup, which
        // React flushes after that commit, not with it — so it is awaited, never read at once.
        await waitFor(() => expect(cs.cancelCalls).toEqual(['rep_1']));
        await waitFor(() => expect(scheduler.pending()).toBe(0));
    });

    test('a refused dry run is said beside the changeset, which stays', async () => {
        stagingConversation();
        installMockChangesetFetcher({ dryRunImpl: async () => ({ kind: 'rejected', message: 'the tenant\'s dry-run slot is held' }) });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-dry-run'));

        expect(await screen.findByTestId('changeset-dry-run-error')).toHaveTextContent('The dry run was refused: the tenant\'s dry-run slot is held');
        expect(screen.getByTestId('changeset-region')).toBeInTheDocument();
        expect(screen.queryByTestId('changeset-dry-run-report')).not.toBeInTheDocument();
    });

    test('a base that moved re-stages as an apply would, onto the re-seeded changeset', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher({ dryRunImpl: async () => ({ kind: 'stale', reseededChangesetId: 'cs-2', base: 'v6', message: 'moved' }) });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-dry-run'));

        expect(await screen.findByTestId('changeset-error')).toHaveTextContent('re-staged on v6');
        await waitFor(() => expect(cs.getCalls).toContain('cs-2'));
        expect(cs.reportCalls).toHaveLength(0);
    });

    test('a report that cannot be read stops the reading and says so', async () => {
        stagingConversation();
        const cs = installMockChangesetFetcher();
        cs.fetcher.dryRunReport = async (): Promise<DryRunView> => { throw new Error('network'); };
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-dry-run'));
        await advanceOnceArmed(0);

        expect(await screen.findByTestId('changeset-dry-run-error')).toHaveTextContent('Couldn\'t read the dry run\'s report');
        // Asked again only by the person.
        expect(screen.getByTestId('changeset-dry-run')).not.toBeDisabled();
        expect(scheduler.pending()).toBe(0);

        // Asked again, the replay whose report could not be read is let go of first: it may still
        // hold the tenant's one slot, and the new one would be refused behind it.
        fireEvent.click(screen.getByTestId('changeset-dry-run'));
        await waitFor(() => expect(cs.dryRunCalls).toHaveLength(2));
        expect(cs.cancelCalls).toEqual(['rep_1']);
    });

    test('a replay asked for before a turn re-staged the changeset is let go of, never shown beside the new draft', async () => {
        stagingConversation();
        let started: (() => void) | undefined;
        const cs = installMockChangesetFetcher({
            dryRunImpl: async () => {
                await new Promise<void>((resolve) => { started = resolve; });
                return { kind: 'started', reportId: 'rep_old' };
            },
        });
        await stageOne();

        fireEvent.click(screen.getByTestId('changeset-dry-run'));
        await waitFor(() => expect(started).toBeDefined());
        // Apply waits while the dry run is asked for, and does not claim to be applying.
        expect(screen.getByTestId('changeset-apply')).toBeDisabled();
        expect(screen.getByTestId('changeset-apply')).toHaveTextContent('Confirm & Apply');

        await send('and no more than 500000 a day');
        await waitFor(() => expect(cs.getCalls.length).toBeGreaterThan(1));
        started!();

        await waitFor(() => expect(cs.cancelCalls).toEqual(['rep_old']));
        expect(cs.reportCalls).toHaveLength(0);
        expect(screen.queryByTestId('changeset-dry-run-report')).not.toBeInTheDocument();
    });
});
