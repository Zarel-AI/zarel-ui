// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';
import { recording, reports, type RecordedCall } from '../../validation/constraint-checker-doubles.js';

describe('compileFieldValidator — number', () => {
    it('coerces "42" to 42 (covers spec scenario 2)', () => {
        const field: FieldToolDefinition = {
            name: 'p', type: 'number', required: false, label: 'p',
            constraints: { minimum: 0, maximum: 100 },
        };
        const v = compileFieldValidator(field);
        const result = v.safeParse('42');
        expect(result.success).toBe(true);
        if (result.success) expect(result.data).toBe(42);
    });

    it('rejects a value the predicate reported against', () => {
        const field: FieldToolDefinition = {
            name: 'p', type: 'number', required: false, label: 'p',
            constraints: { minimum: 10 },
        };
        const v = compileFieldValidator(field, {
            checkConstraints: reports({ rule: 'minimum', expected: 10, actual: 5 }),
        });
        expect(v.safeParse('5').success).toBe(false);
    });

    it('hands the predicate the COERCED number, never the DOM string', () => {
        // The registry's numeric predicates guard on `typeof value === 'number'` and return no
        // errors otherwise — so passing `'5'` through would settle every numeric rule silently.
        const calls: RecordedCall[] = [];
        compileFieldValidator(
            { name: 'p', type: 'number', required: false, label: 'p', constraints: { maximum: 100 } },
            { checkConstraints: recording(calls) },
        ).safeParse('101');
        expect(calls).toEqual([{
            field: { name: 'p', fieldType: 'number', constraints: { maximum: 100 } },
            value: 101,
        }]);
    });

    it('treats empty string as undefined (FR-C03)', () => {
        const field: FieldToolDefinition = {
            name: 'p', type: 'number', required: false, label: 'p',
        };
        const v = compileFieldValidator(field);
        const result = v.safeParse('');
        expect(result.success).toBe(true);
        if (result.success) expect(result.data).toBeUndefined();
    });

    it('rejects when required and value is undefined or empty', () => {
        const field: FieldToolDefinition = {
            name: 'p', type: 'number', required: true, label: 'p',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('').success).toBe(false);
        expect(v.safeParse(undefined).success).toBe(false);
        expect(v.safeParse(0).success).toBe(true);
    });

    it('treats NaN as undefined (no coercion error)', () => {
        const field: FieldToolDefinition = {
            name: 'p', type: 'number', required: false, label: 'p',
        };
        const v = compileFieldValidator(field);
        const result = v.safeParse('abc');
        expect(result.success).toBe(true);
        if (result.success) expect(result.data).toBeUndefined();
    });
});
