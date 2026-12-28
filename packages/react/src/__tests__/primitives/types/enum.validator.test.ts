// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';
import { parseIssue } from '../../../i18n/translate-issue.js';

describe('compileFieldValidator — enum (covers spec scenario 3)', () => {
    it('accepts values present in field.options', () => {
        const field: FieldToolDefinition = {
            name: 's', type: 'enum', required: false, label: 's',
            options: ['a', 'b', 'c'],
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('a').success).toBe(true);
        expect(v.safeParse('b').success).toBe(true);
    });

    it('rejects values outside field.options ("d" rejected)', () => {
        const field: FieldToolDefinition = {
            name: 's', type: 'enum', required: false, label: 's',
            options: ['a', 'b', 'c'],
        };
        const v = compileFieldValidator(field);
        const result = v.safeParse('d');
        expect(result.success).toBe(false);
        if (!result.success) {
            const issues = result.error.issues.map((i) => parseIssue(i.message));
            const enumIssue = issues.find((iss) => iss?.key === 'validation.enumValue');
            expect(enumIssue).not.toBeNull();
            expect(enumIssue?.params?.options).toBe('a, b, c');
        }
    });

    it('required ⇒ rejects empty string', () => {
        const field: FieldToolDefinition = {
            name: 's', type: 'enum', required: true, label: 's',
            options: ['a', 'b'],
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('').success).toBe(false);
    });
});
