// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
// ADR-0134 — first-class rendering for `reference` / `reference[]` fields.
// Renders the resolved label from the record's `ref_labels` sidecar, falling
// back to `<entity>#<id>` when no label is available (target not found or not
// visible to the caller). Purely presentational — no fetching; all resolution
// is server-side (record-service, batched, and read-scoped per target entity).

import { cn } from '../../lib/cn.js';
import { stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import { singleRefLabel, refLabelAt } from './ref-label.js';
import type { PerTypeDisplayProps } from './shared.js';

// How many labels a `reference[]` cell shows before collapsing to "+K more"
// (ADR-0134 FR-010). The full list is shown in the record-detail panel.
const ARRAY_CELL_CAP = 3;

function fallback(field: PerTypeDisplayProps['field'], id: unknown): string {
    return `${field.references ?? '?'}#${stringFromInput(id)}`;
}

export function ReferenceDisplay({ field, value, displayLabel, className }: PerTypeDisplayProps): JSX.Element {
    const isArray = field.type === 'reference[]';

    if (isArray) {
        const ids = Array.isArray(value) ? value : [];
        if (ids.length === 0) {
            return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
        }
        const texts = ids.map((id, i) => refLabelAt(displayLabel, i) ?? fallback(field, id));
        const shown = texts.slice(0, ARRAY_CELL_CAP);
        const extra = texts.length - shown.length;
        return (
            <span className={className} title={texts.join(', ')}>
                {shown.join(', ')}
                {extra > 0 ? <span className="text-muted-foreground"> +{extra} more</span> : null}
            </span>
        );
    }

    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    return (
        <span className={className} title={fallback(field, value)}>
            {singleRefLabel(displayLabel) ?? fallback(field, value)}
        </span>
    );
}
