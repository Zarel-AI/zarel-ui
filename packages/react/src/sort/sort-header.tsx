// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sortable column header — wraps the cell content in a clickable button that
// drives deriveNextSort(currentSort, fieldName, isShiftClick). Adds the
// SortIndicator (arrow + optional numeric badge) when this column has a sort.
// Sets aria-sort on the host <th> per WAI-ARIA Authoring Practices.

import type { SortDir, SortSpec } from '@zarel-ai/sdk';
import { deriveNextSort } from './derive-next-sort.js';
import { SortIndicator } from './sort-indicator.js';

export interface SortHeaderProps {
    fieldName: string;
    sortable: boolean;
    sort: ReadonlyArray<SortSpec>;
    /** The order an empty `sort` stands for — the entity's declared `default_sort`. */
    declaredSort?: ReadonlyArray<SortSpec>;
    onSortChange: (next: SortSpec[]) => void;
    children: React.ReactNode;
}

export function SortHeader({ fieldName, sortable, sort, declaredSort, onSortChange, children }: SortHeaderProps): React.JSX.Element {
    const idx = sort.findIndex((s) => s.field === fieldName);
    const entry = idx === -1 ? undefined : sort[idx];
    const dir: SortDir | null = entry?.dir ?? null;
    const ariaSort: 'ascending' | 'descending' | 'none' = dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none';

    if (!sortable) {
        return <>{children}</>;
    }
    return (
        <button
            type="button"
            aria-sort={ariaSort}
            className="inline-flex items-center gap-1 cursor-pointer bg-transparent text-left font-medium hover:underline"
            onClick={(e) => onSortChange(deriveNextSort(sort, fieldName, e.shiftKey, declaredSort))}
            data-testid={`sort-header-${fieldName}`}
        >
            {children}
            <SortIndicator dir={dir} priorityIndex={idx === -1 ? 0 : idx} totalSorts={sort.length} />
        </button>
    );
}
