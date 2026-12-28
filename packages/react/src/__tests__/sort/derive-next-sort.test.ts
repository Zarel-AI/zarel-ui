// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import { deriveNextSort } from '../../sort/derive-next-sort.js';

describe('deriveNextSort (US4 / FR-E03)', () => {
    describe('plain click (cycles asc → desc → none)', () => {
        it('empty current → primary asc on the clicked field', () => {
            expect(deriveNextSort([], 'priority', false)).toEqual([
                { field: 'priority', dir: 'asc' },
            ]);
        });

        it('field is sole asc → flips to desc', () => {
            expect(deriveNextSort([{ field: 'priority', dir: 'asc' }], 'priority', false)).toEqual([
                { field: 'priority', dir: 'desc' },
            ]);
        });

        it('field is sole desc → cycles to none (empty array)', () => {
            expect(deriveNextSort([{ field: 'priority', dir: 'desc' }], 'priority', false)).toEqual([]);
        });

        it('field is non-primary or absent → becomes new sole primary asc (clears others)', () => {
            expect(deriveNextSort(
                [{ field: 'priority', dir: 'desc' }, { field: 'created_at', dir: 'asc' }],
                'created_at',
                false,
            )).toEqual([{ field: 'created_at', dir: 'asc' }]);
        });

        it('different field clicked when primary is sole → replaces primary', () => {
            expect(deriveNextSort(
                [{ field: 'priority', dir: 'asc' }],
                'created_at',
                false,
            )).toEqual([{ field: 'created_at', dir: 'asc' }]);
        });
    });

    describe('shift-click (manages secondary sorts)', () => {
        it('absent field + shift-click → appends as asc secondary', () => {
            expect(deriveNextSort(
                [{ field: 'priority', dir: 'desc' }],
                'created_at',
                true,
            )).toEqual([
                { field: 'priority', dir: 'desc' },
                { field: 'created_at', dir: 'asc' },
            ]);
        });

        it('present asc + shift-click → flips to desc at same position', () => {
            expect(deriveNextSort(
                [
                    { field: 'priority', dir: 'desc' },
                    { field: 'created_at', dir: 'asc' },
                ],
                'created_at',
                true,
            )).toEqual([
                { field: 'priority', dir: 'desc' },
                { field: 'created_at', dir: 'desc' },
            ]);
        });

        it('present desc + shift-click → removes (preserves order of others)', () => {
            expect(deriveNextSort(
                [
                    { field: 'priority', dir: 'desc' },
                    { field: 'created_at', dir: 'desc' },
                ],
                'created_at',
                true,
            )).toEqual([{ field: 'priority', dir: 'desc' }]);
        });

        it('shift-click on primary asc → flips primary to desc, others untouched', () => {
            expect(deriveNextSort(
                [
                    { field: 'priority', dir: 'asc' },
                    { field: 'created_at', dir: 'desc' },
                ],
                'priority',
                true,
            )).toEqual([
                { field: 'priority', dir: 'desc' },
                { field: 'created_at', dir: 'desc' },
            ]);
        });
    });

    // An empty order stands for the entity's declared `default_sort`, so removing a sort
    // that IS the declared one would change nothing; the click turns it asc instead.
    describe('against a declared order', () => {
        const declared = [{ field: 'priority', dir: 'desc' as const }];

        it('the declared sole desc, clicked, turns asc rather than staying put', () => {
            expect(deriveNextSort(declared, 'priority', false, declared)).toEqual([{ field: 'priority', dir: 'asc' }]);
        });

        it('the declared sole desc, shift-clicked, turns asc rather than staying put', () => {
            expect(deriveNextSort(declared, 'priority', true, declared)).toEqual([{ field: 'priority', dir: 'asc' }]);
        });

        it('an explicit desc that differs from the declared order is still removed', () => {
            expect(deriveNextSort([{ field: 'title', dir: 'desc' }], 'title', false, declared)).toEqual([]);
        });
    });
});
