// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The pending-decisions fetcher registry: the two cheap counts a top bar's bell reads. The runtime
 * plane counts the approval requests the person may resolve; the contract plane counts the publications
 * awaiting their approval. They are two reads of two planes, so neither is coupled to the other, and the
 * host registers each over its own client.
 */
export interface PendingDecisionsFetcher {
    /** Pending approval requests the person may resolve. */
    approvalRequests(): Promise<number>;
    /** Publications awaiting the person's approval. */
    publications(): Promise<number>;
}

let defaultPendingDecisionsFetcher: PendingDecisionsFetcher | undefined;

export function setDefaultPendingDecisionsFetcher(fetcher: PendingDecisionsFetcher | undefined): void {
    defaultPendingDecisionsFetcher = fetcher;
}

export function getDefaultPendingDecisionsFetcher(): PendingDecisionsFetcher | undefined {
    return defaultPendingDecisionsFetcher;
}

export function requireDefaultPendingDecisionsFetcher(): PendingDecisionsFetcher {
    if (!defaultPendingDecisionsFetcher) {
        throw new Error('transitions.pendingDecisionsFetcherNotConfigured');
    }
    return defaultPendingDecisionsFetcher;
}
