// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import { derivePageBounds } from '../../pagination/derive-page-bounds.js';

describe('derivePageBounds (US1)', () => {
    it('returns zeros when total=0', () => {
        expect(derivePageBounds({ page: 1, pageSize: 20, total: 0 })).toEqual({
            from: 0, to: 0, hasPrev: false, hasNext: false, lastPage: 1,
        });
    });

    it('returns first-page bounds 1..pageSize when total > pageSize', () => {
        expect(derivePageBounds({ page: 1, pageSize: 20, total: 47 })).toEqual({
            from: 1, to: 20, hasPrev: false, hasNext: true, lastPage: 3,
        });
    });

    it('clips `to` at total on the last page', () => {
        expect(derivePageBounds({ page: 3, pageSize: 20, total: 47 })).toEqual({
            from: 41, to: 47, hasPrev: true, hasNext: false, lastPage: 3,
        });
    });

    it('clamps page > lastPage', () => {
        const b = derivePageBounds({ page: 99, pageSize: 20, total: 47 });
        expect(b.from).toBe(41);
        expect(b.to).toBe(47);
        expect(b.hasNext).toBe(false);
    });

    it('clamps page < 1', () => {
        const b = derivePageBounds({ page: 0, pageSize: 20, total: 47 });
        expect(b.from).toBe(1);
        expect(b.hasPrev).toBe(false);
    });

    it('lastPage is ceil(total/pageSize)', () => {
        expect(derivePageBounds({ page: 1, pageSize: 7, total: 22 }).lastPage).toBe(4);
    });

    it('handles pageSize <= 0 by returning empty bounds', () => {
        expect(derivePageBounds({ page: 1, pageSize: 0, total: 47 })).toEqual({
            from: 0, to: 0, hasPrev: false, hasNext: false, lastPage: 1,
        });
    });
});
