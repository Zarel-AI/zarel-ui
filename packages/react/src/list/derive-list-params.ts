// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Pure function: maps internal table state to the SDK's RecordListParams.
// Splits responsibility from the provider so `<EntityTableProvider>` can stay
// focused on state orchestration, and so call-site tests can verify the
// state→params projection in isolation.

import type {
    FilterValue,
    RecordListParams,
    SortSpec,
} from '@zarel-ai/sdk';

export interface TableState {
    filters: Record<string, FilterValue>;
    sort: SortSpec[];
    page: number;
    pageSize: number;
}

export function deriveListParams(state: TableState): RecordListParams {
    const params: RecordListParams = {
        limit: state.pageSize,
        offset: Math.max(0, (state.page - 1) * state.pageSize),
    };
    if (Object.keys(state.filters).length > 0) {
        params.filters = state.filters;
    }
    if (state.sort.length > 0) {
        params.sort = state.sort;
    }
    return params;
}
