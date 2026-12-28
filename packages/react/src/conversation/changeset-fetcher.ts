// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 — the injected changeset bridge (registry), mirroring the ConversationFetcher.
// OPTIONAL: when no fetcher is registered (runtime conversation, Desk), <Conversation>
// renders no changeset region and behaves exactly as before (FR-017). The host
// supplies the implementation over its SDK client; the library constructs no
// transport of its own (ADR-0093 / QI-001).

import type { ApplyOutcome, ChangesetView, CheckLabelLocale, CheckLabelText, DryRunStartOutcome, DryRunView } from './types.js';

export interface ChangesetFetcher {
    /**
     * GET the changeset for display. Resolves `{ gone: true }` when it is no
     * longer pending/stale (applied / discarded / absent) so the UI clears it.
     */
    get(changesetId: string): Promise<ChangesetView | { gone: true }>;

    /**
     * Apply the changeset — the SOLE contract-mutation path. `base`
     * is the deliberate consent over a known base. The host
     * maps the wire result/errors to an ApplyOutcome (applied / stale / rejected).
     */
    apply(changesetId: string, base: string): Promise<ApplyOutcome>;

    /**
     * Write the person's words for a staged check's label, in every locale, replacing the platform's.
     * Rejects when the write is refused; the region reads the changeset again on success.
     */
    putCheckLabels(changesetId: string, entity: string, check: string, labels: Readonly<Record<CheckLabelLocale, CheckLabelText>>): Promise<void>;

    /** Discard the changeset (shelve it). */
    discard(changesetId: string): Promise<void>;

    /**
     * Replay what an apply of the changeset would make live over the last `days` days of traffic.
     * Mutates nothing: the host maps a started job and the refusals to a DryRunStartOutcome.
     */
    dryRun(changesetId: string, days: number): Promise<DryRunStartOutcome>;

    /** Read the report of a dry run `dryRun` started. */
    dryRunReport(reportId: string): Promise<DryRunView>;

    /**
     * Let go of a dry run that still runs: a replay holds the tenant's one dry-run slot until it
     * ends, so the region cancels one whose changeset it no longer shows.
     */
    cancelDryRun(reportId: string): Promise<void>;
}

let defaultChangesetFetcher: ChangesetFetcher | undefined;

/** Register the changeset fetcher (opt-in). Omit to disable the region entirely. */
export function setDefaultChangesetFetcher(fetcher: ChangesetFetcher | undefined): void {
    defaultChangesetFetcher = fetcher;
}

export function getDefaultChangesetFetcher(): ChangesetFetcher | undefined {
    return defaultChangesetFetcher;
}
