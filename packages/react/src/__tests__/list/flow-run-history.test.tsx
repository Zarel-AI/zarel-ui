// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T090 / US4 — <FlowRunHistory> tests.
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowRunHistory } from '../../list/flow-run-history.js';
import { setDefaultFlowsFetcher } from '../../fetchers/flows-fetcher.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import type { FlowRun } from '../../forms/types.js';

function wrap(ui: React.ReactElement, locale: 'en' | 'es' = 'en'): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // `en` hands back the key, so the component's own bundled fallback answers. `es` answers from
    // the bundled Spanish catalogue, the way the dashboard's bridge does — the library's fallback
    // is English only, so a key missing from `es` still reads as English, not as the key.
    const t = locale === 'en' ? (k: string): string => k : (k: string): string => defaultMessages.es[k] ?? k;
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale, t }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

/**
 * The rows `GET /runtime/flows/instances` actually sends.
 *
 * This fixture carried `started_at` / `completed_at` / `steps[]` — none of which the
 * route has ever sent. Being hand-built, it modelled MORE than its seam, so the suite
 * stayed green while the component threw `undefined.map` in production for every flow
 * with a run. Keep this matched to `FlowInstanceRow` in `@zarel-ai/data-access`.
 */
const RUNS: ReadonlyArray<FlowRun> = [
    {
        id: 'run-1',
        flow_name: 'process_refund',
        status: 'completed',
        created_at: '2026-05-18T10:00:00.000Z',
        updated_at: '2026-05-18T10:00:05.000Z',
    },
    {
        id: 'run-2',
        flow_name: 'process_refund',
        status: 'failed',
        created_at: '2026-05-18T10:01:00.000Z',
        updated_at: '2026-05-18T10:01:00.400Z',
    },
    {
        // In flight — `updated_at` is the last heartbeat, NOT an end, so no duration.
        id: 'run-3',
        flow_name: 'process_refund',
        status: 'running',
        created_at: '2026-05-18T10:02:00.000Z',
        updated_at: '2026-05-18T10:02:30.000Z',
    },
];

describe('<FlowRunHistory> (US4)', () => {
    beforeEach(() => setDefaultFlowsFetcher(undefined));

    it('renders empty state when listRuns returns []', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn(),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn().mockResolvedValue([]),
        });
        render(wrap(<FlowRunHistory flow="process_refund" />));
        await waitFor(() => expect(screen.queryByTestId('flow-run-history-empty')).not.toBeNull());
    });

    it('renders a row per run, with its status', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn(),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn().mockResolvedValue(RUNS),
        });
        render(wrap(<FlowRunHistory flow="process_refund" />));
        await waitFor(() => expect(screen.getByTestId('flow-run-history-items')).toBeInTheDocument());
        expect(screen.getByTestId('flow-run-run-1')).toBeInTheDocument();
        expect(screen.getByTestId('flow-run-run-2')).toBeInTheDocument();
        expect(screen.getByTestId('flow-run-status-run-1').textContent).toBe('Completed');
        expect(screen.getByTestId('flow-run-status-run-2').textContent).toBe('Failed');
    });

    it('labels every status in Spanish, not with the raw status', async () => {
        // All five statuses the DB CHECK admits. It printed `run.status` verbatim, so a Spanish
        // `/admin/flows` read `completed`.
        const spanish = {
            running: 'En ejecución',
            paused: 'Pausado',
            resuming: 'Reanudando',
            completed: 'Completado',
            failed: 'Fallido',
        } satisfies Record<FlowRun['status'], string>;
        // Plus one status newer than this build — the wire is not parsed against the union.
        const statuses = [...Object.keys(spanish), 'cancelled'] as Array<FlowRun['status']>;
        const runs = statuses.map((status) => ({
            id: status,
            flow_name: 'process_refund',
            status,
            created_at: '2026-05-18T10:00:00.000Z',
            updated_at: '2026-05-18T10:00:05.000Z',
        }));
        setDefaultFlowsFetcher({
            list: vi.fn(),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn().mockResolvedValue(runs),
        });
        render(wrap(<FlowRunHistory flow="process_refund" />, 'es'));
        await waitFor(() => expect(screen.getByTestId('flow-run-history-items')).toBeInTheDocument());
        for (const [status, label] of Object.entries(spanish)) {
            expect(screen.getByTestId(`flow-run-status-${status}`).textContent).toBe(label);
        }
        expect(screen.getByTestId('flow-run-status-cancelled').textContent).toBe('cancelled');
    });

    it('shows the raw status when the host answers its label with an empty string', async () => {
        // `useI18n` passes a host's answer through unless it is the key itself, so an empty-string
        // miss policy would otherwise leave the status span blank.
        setDefaultFlowsFetcher({
            list: vi.fn(),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn().mockResolvedValue(RUNS),
        });
        const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(
            <QueryClientProvider client={qc}>
                <I18nProvider value={{ locale: 'en', t: () => '' }}><FlowRunHistory flow="process_refund" /></I18nProvider>
            </QueryClientProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('flow-run-history-items')).toBeInTheDocument());
        expect(screen.getByTestId('flow-run-status-run-1').textContent).toBe('completed');
    });

    it('renders a duration only for a run that has ENDED', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn(),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn().mockResolvedValue(RUNS),
        });
        render(wrap(<FlowRunHistory flow="process_refund" />));
        await waitFor(() => expect(screen.getByTestId('flow-run-history-items')).toBeInTheDocument());
        // Terminal: `updated_at - created_at` IS the run's duration.
        expect(screen.getByTestId('flow-run-duration-run-1').textContent).toBe('5s');
        expect(screen.getByTestId('flow-run-duration-run-2').textContent).toBe('400ms');
        // Still running: `updated_at` is a heartbeat, and reading it as an end would
        // print a confident, wrong number.
        expect(screen.queryByTestId('flow-run-duration-run-3')).toBeNull();
    });

    it('renders no per-step list — the run row carries no steps', async () => {
        // The regression guard for the crash: the route sends no `steps`, so the
        // component must not reach for one. Before, `run.steps.map(...)` threw.
        setDefaultFlowsFetcher({
            list: vi.fn(),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn().mockResolvedValue(RUNS),
        });
        render(wrap(<FlowRunHistory flow="process_refund" />));
        await waitFor(() => expect(screen.getByTestId('flow-run-history-items')).toBeInTheDocument());
        expect(screen.queryByTestId('flow-run-steps-run-1')).toBeNull();
        expect(screen.getByTestId('flow-run-status-run-3').textContent).toBe('Running');
    });

    it('clicking a run fires onSelectRun', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn(),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn().mockResolvedValue(RUNS),
        });
        const onSelectRun = vi.fn();
        render(wrap(<FlowRunHistory flow="process_refund" onSelectRun={onSelectRun} />));
        await waitFor(() => expect(screen.getByTestId('flow-run-history-items')).toBeInTheDocument());
        fireEvent.click(screen.getByTestId('flow-run-run-1').querySelector('button')!);
        expect(onSelectRun).toHaveBeenCalledWith('run-1');
    });
});
