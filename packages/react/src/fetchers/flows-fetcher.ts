// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T025 / Spec-045 T021 — flows fetcher registry.
 *
 * After Spec-045, `list()` and `get()` return `Promise<Result<…, ParseError>>`.
 */
import type { FlowEdit, FlowRun } from '../forms/types.js';
import type { Result, ParseError, Flow } from './schemas/index.js';

export interface FlowsFetcher {
    list(): Promise<Result<ReadonlyArray<Flow>, ParseError>>;
    get(name: string): Promise<Result<Flow, ParseError>>;
    /** `POST /contract/flows`: the declaration in, the flow as the route answers it out. */
    create(data: FlowEdit): Promise<Flow>;
    /** `PUT /contract/flows/{name}`: a REPLACE, so `data` is the whole declaration. */
    update(name: string, data: FlowEdit): Promise<Flow>;
    delete(name: string): Promise<void>;
    listRuns(name: string): Promise<ReadonlyArray<FlowRun>>;
}

let defaultFlowsFetcher: FlowsFetcher | undefined;

export function setDefaultFlowsFetcher(fetcher: FlowsFetcher | undefined): void {
    defaultFlowsFetcher = fetcher;
}

export function getDefaultFlowsFetcher(): FlowsFetcher | undefined {
    return defaultFlowsFetcher;
}

export function requireDefaultFlowsFetcher(): FlowsFetcher {
    if (!defaultFlowsFetcher) {
        throw new Error('flows.fetcherNotConfigured');
    }
    return defaultFlowsFetcher;
}
