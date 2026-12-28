// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 — a configurable in-memory ChangesetFetcher for the conversation tests.
// Records calls so tests can assert QI-A (apply only via the region control)
// and the staleness / reload flows.

import { setDefaultChangesetFetcher, type ChangesetFetcher } from '../../conversation/changeset-fetcher.js';
import type { ApplyOutcome, ChangesetView, CheckLabelLocale, CheckLabelText, DryRunStartOutcome, DryRunView } from '../../conversation/types.js';

/** One `putCheckLabels` call: which changeset, which check, and the words written. */
export interface PutCheckLabelsCall {
    id: string;
    entity: string;
    check: string;
    labels: Readonly<Record<CheckLabelLocale, CheckLabelText>>;
}

export const DEFAULT_VIEW: ChangesetView = {
    id: 'cs-1',
    status: 'pending',
    base: 'v5',
    draftYaml: 'entities:\n  - name: clients\n',
    delta: { kind: 'changes', changes: [{ kind: 'add', label: 'clients.tier string' }] },
    checkLabels: [],
};

export interface MockChangesetConfig {
    /** Map of changeset id → view (or `{ gone: true }`). Defaults to DEFAULT_VIEW for any id. */
    views?: Record<string, ChangesetView | { gone: true }>;
    /** Replaces the read; a throw is a read that failed. */
    getImpl?: (id: string) => Promise<ChangesetView | { gone: true }>;
    applyImpl?: (id: string, base: string) => Promise<ApplyOutcome>;
    discardImpl?: (id: string) => Promise<void>;
    dryRunImpl?: (id: string, days: number) => Promise<DryRunStartOutcome>;
    putCheckLabelsImpl?: (call: PutCheckLabelsCall) => Promise<void>;
    /** The reports a dry run's reads answer, in order; the last one repeats. */
    reports?: DryRunView[];
}

export interface MockChangesetHandle {
    fetcher: ChangesetFetcher;
    getCalls: string[];
    applyCalls: Array<{ id: string; base: string }>;
    discardCalls: string[];
    dryRunCalls: Array<{ id: string; days: number }>;
    reportCalls: string[];
    cancelCalls: string[];
    putCheckLabelsCalls: PutCheckLabelsCall[];
    setView: (id: string, view: ChangesetView | { gone: true }) => void;
}

export function installMockChangesetFetcher(config: MockChangesetConfig = {}): MockChangesetHandle {
    const views: Record<string, ChangesetView | { gone: true }> = { ...config.views };
    const getCalls: string[] = [];
    const applyCalls: Array<{ id: string; base: string }> = [];
    const discardCalls: string[] = [];
    const dryRunCalls: Array<{ id: string; days: number }> = [];
    const reportCalls: string[] = [];
    const cancelCalls: string[] = [];
    const putCheckLabelsCalls: PutCheckLabelsCall[] = [];
    const reports = config.reports ?? [{ status: 'running', processed: 0, total: null }];

    const fetcher: ChangesetFetcher = {
        get: async (id) => {
            getCalls.push(id);
            if (config.getImpl) return await config.getImpl(id);
            return views[id] ?? { ...DEFAULT_VIEW, id };
        },
        apply: async (id, base) => {
            applyCalls.push({ id, base });
            if (config.applyImpl) return await config.applyImpl(id, base);
            return { kind: 'applied', appliedVersion: 6 };
        },
        discard: async (id) => {
            discardCalls.push(id);
            if (config.discardImpl) return await config.discardImpl(id);
        },
        dryRun: async (id, days) => {
            dryRunCalls.push({ id, days });
            if (config.dryRunImpl) return await config.dryRunImpl(id, days);
            return { kind: 'started', reportId: 'rep_1' };
        },
        dryRunReport: async (reportId) => {
            reportCalls.push(reportId);
            const report = reports[Math.min(reportCalls.length - 1, reports.length - 1)];
            if (report === undefined) throw new Error('the mock holds no dry-run report');
            return report;
        },
        cancelDryRun: async (reportId) => {
            cancelCalls.push(reportId);
        },
        putCheckLabels: async (id, entity, check, labels) => {
            const call = { id, entity, check, labels };
            putCheckLabelsCalls.push(call);
            if (config.putCheckLabelsImpl) await config.putCheckLabelsImpl(call);
        },
    };

    setDefaultChangesetFetcher(fetcher);
    return {
        fetcher,
        getCalls,
        applyCalls,
        discardCalls,
        dryRunCalls,
        reportCalls,
        cancelCalls,
        putCheckLabelsCalls,
        setView: (id, view): void => {
            views[id] = view;
        },
    };
}

export function uninstallMockChangesetFetcher(): void {
    setDefaultChangesetFetcher(undefined);
}
