// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <FlowRunHistory>.
 *
 * Read-only display of recent runs for a single flow: status, when it started, and
 * how long it took.
 *
 * It used to render a per-step `<ol>` from `run.steps` — a field the route has never
 * sent, so this component threw `Cannot read properties of undefined (reading 'map')`
 * for every flow with at least one run. Step history is a SEPARATE read of
 * `evidence."flows/events"`; it is not carried on the run row, and a run listing is not
 * where it belongs. `onSelectRun` is the hand-off to a per-run view.
 */
import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { useQuery } from '@tanstack/react-query';
import { useI18n, type LibraryI18n } from '../i18n/use-i18n.js';
import { requireDefaultFlowsFetcher } from '../fetchers/flows-fetcher.js';
import type { FlowRun } from '../forms/types.js';

export interface FlowRunHistoryProps {
    readonly flow: string;
    readonly onSelectRun?: (runId: string) => void;
}

function statusClass(status: FlowRun['status']): string {
    return `flow-run-status-${status}`;
}

/**
 * What a reader sees for a status. It printed `run.status` verbatim, so a Spanish page read
 * `completed`.
 *
 * One literal `t('…')` per status rather than a key built from the status: `check-key-coverage.mjs`
 * finds a catalogue key only where a call spells it out, and reads a built one as a dead key.
 */
function statusLabel(status: FlowRun['status'], t: LibraryI18n['t']): string {
    switch (status) {
    case 'running':
        return t('flows.runStatus.running');
    case 'paused':
        return t('flows.runStatus.paused');
    case 'resuming':
        return t('flows.runStatus.resuming');
    case 'completed':
        return t('flows.runStatus.completed');
    case 'failed':
        return t('flows.runStatus.failed');
    default:
        // The wire is not parsed against the union, so a status newer than this build can arrive.
        // Shown raw, as it was before it had a label, rather than as an empty span.
        return status;
    }
}

/** The statuses for which `updated_at` IS the end of the run. */
const TERMINAL: ReadonlySet<FlowRun['status']> = new Set(['completed', 'failed']);

/** How long the run took, or `null` while it is still in flight. */
function runDuration(run: FlowRun): string | null {
    if (!TERMINAL.has(run.status)) return null;
    const ms = new Date(run.updated_at).getTime() - new Date(run.created_at).getTime();
    if (!Number.isFinite(ms) || ms < 0) return null;
    return ms < 1000 ? `${ms}ms` : `${Math.round(ms / 1000)}s`;
}

export function FlowRunHistory(props: FlowRunHistoryProps): React.ReactElement {
    const { t } = useI18n();

    // Always-enabled query; see role-list.tsx for the timing rationale.
    const runsQuery = useQuery({
        queryKey: ['@zarel-ai/react', 'flows', props.flow, 'runs'] as const,
        queryFn: () => requireDefaultFlowsFetcher().listRuns(props.flow),
    });

    if (runsQuery.error) {
        const msg = thrownTextOf(runsQuery.error);
        return <p role="alert">{t(msg as never) || msg}</p>;
    }

    if (runsQuery.isPending) {
        return <output aria-live="polite" data-testid="flow-run-history-loading">{t('common.loading') || 'Loading…'}</output>;
    }

    const runs: ReadonlyArray<FlowRun> = runsQuery.data ?? [];

    return (
        <section aria-label={t('flows.history.label' as never) || 'Flow run history'} data-testid="flow-run-history">
            <h3>{t('flows.history.heading' as never) || 'Recent runs'}</h3>
            {runs.length === 0 ? (
                <p data-testid="flow-run-history-empty">{t('flows.history.empty' as never) || 'No runs yet.'}</p>
            ) : (
                <ul data-testid="flow-run-history-items">
                    {runs.map((run) => (
                        <li key={run.id} className={statusClass(run.status)} data-testid={`flow-run-${run.id}`}>
                            <button type="button" onClick={() => props.onSelectRun?.(run.id)}>
                                <header>
                                    <span data-testid={`flow-run-status-${run.id}`}>{statusLabel(run.status, t) || run.status}</span>
                                    <time dateTime={run.created_at}>{new Date(run.created_at).toLocaleString()}</time>
                                    {runDuration(run) && (
                                        <span data-testid={`flow-run-duration-${run.id}`}>{runDuration(run)}</span>
                                    )}
                                </header>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
