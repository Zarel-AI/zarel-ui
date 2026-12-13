// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Filter primitives — type re-exports + canonicaliseFilterValue.
//
// canonicaliseFilterValue is the inverse of the SDK's "scalar shorthand"
// rule: callers pass either a raw scalar (legacy) OR a typed FilterExpr
// (modern). This helper normalises to FilterExpr[] so downstream UI code
// (chip pills, popover edits) can always assume the same shape.

import type { FilterExpr, FilterValue } from '@zarel-ai/sdk';

export type { FilterOp, FilterExpr, FilterValue, SortDir, SortSpec } from '@zarel-ai/sdk';

export function canonicaliseFilterValue(v: FilterValue): FilterExpr[] {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        return [{ op: 'eq', value: v }];
    }
    if (Array.isArray(v)) {
        return v.slice();
    }
    return [v];
}
