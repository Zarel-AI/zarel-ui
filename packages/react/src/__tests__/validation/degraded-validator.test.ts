// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';

describe('compileFieldValidator — degraded types (covers spec scenario 6, FR-C07, FR-C12)', () => {
    const degradedTypes: FieldToolDefinition['type'][] = [
        // `currency` is NOT degraded any more. Its clause here asserted "accepts any value",
        // which was the defect: the type's stored primitive is `{ amount, currency_code }` and the
        // form was emitting a bare number, so the one validator that could have objected was the
        // one pinned to accept everything. Covered by primitives/types/currency.test.tsx.
        // `address` and `geolocation` are not degraded either, for the same reason: their inputs emit a
        // partial object on purpose, and this was the validator letting it through. Covered by
        // validation/composite-shape-validators.test.ts.
        'reference',
        'reference[]',
    ];

    for (const type of degradedTypes) {
        describe(`${type}`, () => {
            it('accepts any value when not required', () => {
                const field: FieldToolDefinition = { name: 'x', type, required: false, label: 'x' };
                const v = compileFieldValidator(field);
                expect(v.safeParse('whatever').success).toBe(true);
                expect(v.safeParse(42).success).toBe(true);
                expect(v.safeParse({ foo: 'bar' }).success).toBe(true);
                expect(v.safeParse(undefined).success).toBe(true);
            });

            it('rejects empty when required', () => {
                const field: FieldToolDefinition = { name: 'x', type, required: true, label: 'x' };
                const v = compileFieldValidator(field);
                expect(v.safeParse(undefined).success).toBe(false);
                expect(v.safeParse('').success).toBe(false);
                if (type === 'reference[]') {
                    expect(v.safeParse([]).success).toBe(false);
                    expect(v.safeParse([1]).success).toBe(true);
                } else {
                    expect(v.safeParse('value').success).toBe(true);
                }
            });

            it('ignores unknown constraints keys without throwing (FR-C12)', () => {
                const field: FieldToolDefinition = {
                    name: 'x',
                    type,
                    required: false,
                    label: 'x',
                    constraints: {
                        multiple_of: 7,
                        format: 'email',
                        exclusive_minimum: 1,
                        exclusive_maximum: 100,
                    },
                };
                expect(() => compileFieldValidator(field)).not.toThrow();
                const v = compileFieldValidator(field);
                expect(v.safeParse('any').success).toBe(true);
            });
        });
    }
});
