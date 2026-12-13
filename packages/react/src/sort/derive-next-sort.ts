// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Pure: given the current SortSpec[], a clicked field name, and whether the
// click was a shift-click, derive the next SortSpec[].
//
// Plain click semantics:
//   - Field is the only sort and asc → flip to desc.
//   - Field is the only sort and desc → remove (back to default).
//   - Field is a non-primary sort (or absent) → make it the new sole primary asc.
//
// Shift-click semantics:
//   - Field absent → append as a secondary asc.
//   - Field present asc → flip to desc (same priority position).
//   - Field present desc → remove (preserve priority gap by shifting others up).
//
// `declared` is the order an empty one stands for: the entity's declared
// `default_sort`, which the server applies when no sort is sent. When
// removing the field would land back on an order the list is ALREADY in, the
// click would change nothing, so the field turns asc instead.

import type { SortSpec } from '@zarel-ai/sdk';

export function deriveNextSort(
    current: ReadonlyArray<SortSpec>,
    field: string,
    isShiftClick: boolean,
    declared: ReadonlyArray<SortSpec> = [],
): SortSpec[] {
    const next = deriveFromShown(current, field, isShiftClick);
    if (next.length === 0 && declared.length > 0 && sameOrder(current, declared)) {
        return [{ field, dir: 'asc' }];
    }
    return next;
}

/** Whether two orders name the same fields, in the same priority, in the same directions. */
export function sameOrder(a: ReadonlyArray<SortSpec>, b: ReadonlyArray<SortSpec>): boolean {
    return a.length === b.length && a.every((s, i) => s.field === b[i]?.field && s.dir === b[i]?.dir);
}

function deriveFromShown(
    current: ReadonlyArray<SortSpec>,
    field: string,
    isShiftClick: boolean,
): SortSpec[] {
    const idx = current.findIndex((s) => s.field === field);
    const existing = idx === -1 ? undefined : current[idx];

    if (!isShiftClick) {
        if (existing !== undefined && current.length === 1) {
            if (existing.dir === 'asc') return [{ field, dir: 'desc' }];
            return [];
        }
        return [{ field, dir: 'asc' }];
    }

    if (existing === undefined) {
        return [...current, { field, dir: 'asc' }];
    }
    if (existing.dir === 'asc') {
        const next = current.slice() as SortSpec[];
        next[idx] = { field, dir: 'desc' };
        return next;
    }
    const next = current.slice() as SortSpec[];
    next.splice(idx, 1);
    return next;
}
