// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Shared harness for <EntityTable> tests — re-exports the M2 helpers and
// adds list-specific factories.

import { vi, type Mock } from 'vitest';
import type { RecordData, RecordListResponse } from '@zarel-ai/sdk';
import type { RecordsFetcher } from '../../records/records-fetcher.js';

export {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    buildCatalog,
    makeQueryClient,
    TASKS_FIELDS,
    type MockSdk,
} from '../forms/test-helpers.js';

export function makeRecords(count: number): RecordData[] {
    const out: RecordData[] = [];
    for (let i = 0; i < count; i++) {
        out.push({
            id: i + 1,
            title: `Task ${i + 1}`,
            due_date: undefined,
            priority: i % 3 === 0 ? 'high' : i % 3 === 1 ? 'medium' : 'low',
            owner_name: 'alice',
            created_at: new Date(2026, 4, 5 - (i % 5)).toISOString(),
            updated_at: new Date(2026, 4, 5 - (i % 5)).toISOString(),
        });
    }
    return out;
}

export function listResponse(records: RecordData[], total?: number): RecordListResponse {
    return {
        records,
        total: total ?? records.length,
    };
}

export function makeListMock(records: RecordData[], total?: number): Mock<RecordsFetcher['list']> {
    return vi.fn<RecordsFetcher['list']>(async () => listResponse(records, total));
}
