// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal arrow + numeric badge component for sortable column headers.
// Renders nothing when the column isn't sorted; arrow alone for primary
// when total === 1; arrow + numeric badge when total >= 2.

import type { SortDir } from '@zarel-ai/sdk';

export interface SortIndicatorProps {
    dir: SortDir | null;
    priorityIndex: number;
    totalSorts: number;
}

export function SortIndicator({ dir, priorityIndex, totalSorts }: SortIndicatorProps): React.JSX.Element | null {
    if (!dir) return null;
    return (
        <span className="inline-flex items-center gap-0.5 ml-1 text-xs" data-testid="sort-indicator">
            <span aria-hidden="true">{dir === 'asc' ? '↑' : '↓'}</span>
            {totalSorts >= 2 && (
                <span
                    className="inline-flex items-center justify-center rounded-full bg-muted px-1 text-[10px] font-medium"
                    data-testid="sort-priority-badge"
                >
                    {priorityIndex + 1}
                </span>
            )}
        </span>
    );
}
