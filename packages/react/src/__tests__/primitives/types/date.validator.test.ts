// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';

describe('compileFieldValidator — date', () => {
    it('accepts ISO strings and coerces to Date', () => {
        const field: FieldToolDefinition = {
            name: 'd', type: 'date', required: false, label: 'd',
        };
        const v = compileFieldValidator(field);
        const result = v.safeParse('2026-04-01T00:00:00Z');
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data).toBeInstanceOf(Date);
        }
    });

    it('passes through Date instances', () => {
        const field: FieldToolDefinition = {
            name: 'd', type: 'date', required: false, label: 'd',
        };
        const v = compileFieldValidator(field);
        const date = new Date('2026-05-05');
        const result = v.safeParse(date);
        expect(result.success).toBe(true);
    });

    it('treats empty string as undefined (not Invalid Date)', () => {
        const field: FieldToolDefinition = {
            name: 'd', type: 'date', required: false, label: 'd',
        };
        const v = compileFieldValidator(field);
        const result = v.safeParse('');
        expect(result.success).toBe(true);
        if (result.success) expect(result.data).toBeUndefined();
    });

    it('rejects when required and value is undefined', () => {
        const field: FieldToolDefinition = {
            name: 'd', type: 'date', required: true, label: 'd',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('').success).toBe(false);
        expect(v.safeParse(undefined).success).toBe(false);
        expect(v.safeParse('2026-01-01').success).toBe(true);
    });
});
