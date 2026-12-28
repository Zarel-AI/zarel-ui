// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import { canonicaliseFilterValue } from '../../filters/filter-expr.js';

describe('canonicaliseFilterValue', () => {
    it('scalar string → [{op:eq, value:string}]', () => {
        expect(canonicaliseFilterValue('foo')).toEqual([{ op: 'eq', value: 'foo' }]);
    });

    it('scalar number → [{op:eq, value:number}]', () => {
        expect(canonicaliseFilterValue(42)).toEqual([{ op: 'eq', value: 42 }]);
    });

    it('scalar boolean → [{op:eq, value:boolean}]', () => {
        expect(canonicaliseFilterValue(true)).toEqual([{ op: 'eq', value: true }]);
    });

    it('FilterExpr → [FilterExpr]', () => {
        const expr = { op: 'contains' as const, value: 'urgent' };
        expect(canonicaliseFilterValue(expr)).toEqual([expr]);
    });

    it('FilterExpr[] → identity (returns a copy)', () => {
        const arr = [{ op: 'gte' as const, value: 1 }, { op: 'lte' as const, value: 5 }];
        const out = canonicaliseFilterValue(arr);
        expect(out).toEqual(arr);
        // Returns a copy, not the same reference, to avoid mutation surprises.
        expect(out).not.toBe(arr);
    });
});
