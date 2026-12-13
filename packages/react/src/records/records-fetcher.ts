// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Records-fetcher registry (mirrors M1's `setDefaultEntityCatalogFetcher`
// pattern). Spec 013 §research R8 — auto-mounted components need a way to
// reach the SDK without prop-drilling. Consumers register once at app
// startup; the M2 hooks (`useEntityRecord`, `useCreateRecord`,
// `useUpdateRecord`) read from this registry.
//
// The shape matches `RecordsResource.{get, create, update}` from `@zarel-ai/sdk`
// so consumers can typically register `client.runtime.records` directly.

import type {
    RecordListParams,
    RecordListResponse,
    RecordResponse,
} from '@zarel-ai/sdk';

export interface RecordsFetcher {
    get(entity: string, recordId: string | number): Promise<RecordResponse>;
    create(entity: string, data: Record<string, unknown>): Promise<RecordResponse>;
    update(entity: string, recordId: string | number, data: Record<string, unknown>, options?: { readonly confirmationToken?: string }): Promise<RecordResponse>;
    /** List records with optional filters / sort / pagination. */
    list(entity: string, params?: RecordListParams): Promise<RecordListResponse>;
}

let defaultRecordsFetcher: RecordsFetcher | undefined;

/**
 * Register the records fetcher once at app startup. Typical wiring:
 *
 *     import { ZarelClient } from '@zarel-ai/sdk';
 *     import { setDefaultRecordsFetcher } from '@zarel-ai/react';
 *
 *     const client = new ZarelClient({ baseUrl: '...', token: '...' });
 *     setDefaultRecordsFetcher(client.runtime.records);
 */
export function setDefaultRecordsFetcher(fetcher: RecordsFetcher | undefined): void {
    defaultRecordsFetcher = fetcher;
}

export function requireDefaultRecordsFetcher(): RecordsFetcher {
    if (!defaultRecordsFetcher) {
        throw new Error('records.fetcherNotConfigured');
    }
    return defaultRecordsFetcher;
}
