// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Whether `ab` satisfies `min_length: 3` is the registry's answer, pinned by
// `record-validation`'s constraint-matrix golden — this package asks for it (spec
// 20260818-injected-constraint-checker). What is pinned HERE is the half `string` still owns:
// presence, empty-vs-untouched, null normalization, and that an injected verdict reaches the user
// as a localized issue.
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';
import { parseIssue } from '../../../i18n/translate-issue.js';
import { acceptsEverything, reports } from '../../validation/constraint-checker-doubles.js';

describe('compileFieldValidator — string', () => {
    it('surfaces a reported min_length with its bound (covers spec scenario 1)', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: true, label: 't',
            constraints: { min_length: 3, max_length: 10, pattern: '^[a-z]+$' },
        };
        const v = compileFieldValidator(field, {
            checkConstraints: reports({ rule: 'min_length', expected: 3, actual: 2 }),
        });
        const result = v.safeParse('ab');
        expect(result.success).toBe(false);
        if (!result.success) {
            const issues = result.error.issues.map((i) => parseIssue(i.message));
            const minLengthIssue = issues.find((iss) => iss?.key === 'validation.minLength');
            expect(minLengthIssue).not.toBeUndefined();
            expect(minLengthIssue?.params?.min).toBe(3);
        }
    });

    it('rejects a value the predicate reported against', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: false, label: 't',
            constraints: { max_length: 5 },
        };
        const v = compileFieldValidator(field, {
            checkConstraints: reports({ rule: 'max_length', expected: 5, actual: 11 }),
        });
        expect(v.safeParse('hello world').success).toBe(false);
    });

    it('accepts a value the predicate settled cleanly', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: false, label: 't',
            constraints: { pattern: '^[a-z]+$' },
        };
        const v = compileFieldValidator(field, { checkConstraints: acceptsEverything });
        expect(v.safeParse('abc').success).toBe(true);
    });

    it('rejects empty string when required', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: true, label: 't',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('').success).toBe(false);
        expect(v.safeParse('a').success).toBe(true);
    });

    it('accepts empty string when not required', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: false, label: 't',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('').success).toBe(true);
        expect(v.safeParse(undefined).success).toBe(true);
    });
});
