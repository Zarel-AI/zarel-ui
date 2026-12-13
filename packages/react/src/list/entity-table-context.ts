// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal React context backing <EntityTableProvider>. NOT exported from
// the package public surface. Consumers reach the value through the public
// hook `useEntityTable()` (list/use-entity-table.ts).

import { createContext, useContext } from 'react';
import type { FilterValue, RecordData, SortSpec } from '@zarel-ai/sdk';

export interface UseEntityTableReturn {
    records: ReadonlyArray<RecordData>;
    total: number;
    isLoading: boolean;
    isError: boolean;
    error: unknown;
    filters: Record<string, FilterValue>;
    setFilters: (next: Record<string, FilterValue>) => void;
    /**
     * The order the list is in: the one set through `setSort` (or seeded by `defaultSort`), else
     * the entity's declared `default_sort`, which the server applies when no `sort` is sent.
     * `[]` when neither names one.
     */
    sort: SortSpec[];
    /**
     * Sets the order the list is in. An order equal to `declaredSort` is stored as none, so the
     * server applies the declaration rather than receiving it back by name.
     */
    setSort: (next: SortSpec[]) => void;
    /** The entity's declared `default_sort`: what `sort` shows when none is set. `[]` when undeclared. */
    declaredSort: ReadonlyArray<SortSpec>;
    page: number;
    setPage: (next: number) => void;
    pageSize: number;
    setPageSize: (next: number) => void;
    refetch: () => void;
    /** Entity name being listed — kept on the context for child components. */
    entity: string;
}

export const EntityTableContext = createContext<UseEntityTableReturn | null>(null);

export function useEntityTableContext(): UseEntityTableReturn {
    const ctx = useContext(EntityTableContext);
    if (!ctx) {
        throw new Error(
            '@zarel-ai/react: useEntityTable / table primitives must be used within <EntityTableProvider> (or <EntityTable>).',
        );
    }
    return ctx;
}
