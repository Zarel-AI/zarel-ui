// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';
import { parseIssue } from '../../../i18n/translate-issue.js';
import { acceptsEverything, recording, reports, type RecordedCall } from '../../validation/constraint-checker-doubles.js';

// Markdown must validate identically to an equivalent `string` field (FR-010 /
// SC-005). These mirror string.validator.test.ts with type: 'markdown'.

describe('compileFieldValidator — markdown', () => {
    it('surfaces a reported min_length with its bound', () => {
        const field: FieldToolDefinition = {
            name: 'b', type: 'markdown', required: true, label: 'b',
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
            name: 'b', type: 'markdown', required: false, label: 'b',
            constraints: { max_length: 5 },
        };
        const v = compileFieldValidator(field, {
            checkConstraints: reports({ rule: 'max_length', expected: 5, actual: 11 }),
        });
        expect(v.safeParse('hello world').success).toBe(false);
    });

    it('asks the predicate with the same view a `string` field would produce (FR-010 parity)', () => {
        // The parity that matters after the move is that `markdown` reaches the SAME predicate with
        // the same field view — not that a second copy of the string rules is applied to it.
        const constraints = { pattern: '^[a-z]+$' };
        const asMarkdown: RecordedCall[] = [];
        const asString: RecordedCall[] = [];
        compileFieldValidator(
            { name: 'b', type: 'markdown', required: false, label: 'b', constraints },
            { checkConstraints: recording(asMarkdown) },
        ).safeParse('ABC');
        compileFieldValidator(
            { name: 'b', type: 'string', required: false, label: 'b', constraints },
            { checkConstraints: recording(asString) },
        ).safeParse('ABC');
        expect(asMarkdown).toHaveLength(1);
        expect(asMarkdown[0]!.value).toEqual(asString[0]!.value);
        expect(asMarkdown[0]!.field.constraints).toEqual(asString[0]!.field.constraints);
        expect(compileFieldValidator(
            { name: 'b', type: 'markdown', required: false, label: 'b', constraints },
            { checkConstraints: acceptsEverything },
        ).safeParse('abc').success).toBe(true);
    });

    it('rejects missing/empty when required (string parity)', () => {
        const field: FieldToolDefinition = {
            name: 'b', type: 'markdown', required: true, label: 'b',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('').success).toBe(false);
        expect(v.safeParse('a').success).toBe(true);
    });

    it('accepts empty/undefined/null when not required', () => {
        const field: FieldToolDefinition = {
            name: 'b', type: 'markdown', required: false, label: 'b',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse('').success).toBe(true);
        expect(v.safeParse(undefined).success).toBe(true);
        expect(v.safeParse(null).success).toBe(true);
    });

    it('emits encoded validation.required (not raw Zod error) for null on a required field', () => {
        const field: FieldToolDefinition = {
            name: 'b', type: 'markdown', required: true, label: 'b',
        };
        const v = compileFieldValidator(field);
        const result = v.safeParse(null);
        expect(result.success).toBe(false);
        if (!result.success) {
            const issues = result.error.issues.map((i) => parseIssue(i.message));
            expect(issues.some((iss) => iss?.key === 'validation.required')).toBe(true);
        }
    });
});
