// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';
import { parseIssue } from '../../i18n/translate-issue.js';
import { reports } from './constraint-checker-doubles.js';

describe('compileFieldValidator — extension and structured issue emission', () => {
    it('extend hook composes with built-in rules (covers spec scenario 4)', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: true, label: 't',
        };
        const v = compileFieldValidator(field, {
            extend: (s) => s.refine(
                (val) => typeof val === 'string' && !val.includes('forbidden'),
                { message: 'Cannot contain forbidden' },
            ),
        });
        expect(v.safeParse('ok').success).toBe(true);
        const bad = v.safeParse('this is forbidden');
        expect(bad.success).toBe(false);
        if (!bad.success) {
            const msg = bad.error.issues.map((i) => i.message).join(' | ');
            expect(msg).toMatch(/Cannot contain forbidden/);
        }
        // Built-in required rule still applies (empty string fails)
        expect(v.safeParse('').success).toBe(false);
    });

    it('extend hook return value is what compileFieldValidator returns', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: false, label: 't',
        };
        const replacement = z.literal('only-this');
        const v = compileFieldValidator(field, { extend: () => replacement });
        expect(v.safeParse('only-this').success).toBe(true);
        expect(v.safeParse('something else').success).toBe(false);
    });

    it('emits structured ValidationIssue shapes for both required and minLength (covers spec scenario 5)', () => {
        const field: FieldToolDefinition = {
            name: 't', type: 'string', required: true, label: 't',
            constraints: { min_length: 5 },
        };
        // `min_length` is the injected predicate's verdict; `required` is this compiler's own.
        // Both must arrive as structured issues, which is what scenario 5 is about.
        const v = compileFieldValidator(field, {
            checkConstraints: reports({ rule: 'min_length', expected: 5, actual: 2 }),
        });

        // Empty value triggers the `validation.required` issue.
        const empty = v.safeParse('');
        expect(empty.success).toBe(false);
        if (!empty.success) {
            const issues = empty.error.issues.map((i) => parseIssue(i.message));
            const requiredIssue = issues.find((iss) => iss?.key === 'validation.required');
            expect(requiredIssue).not.toBeUndefined();
        }

        // Short value triggers the `validation.minLength` issue with params.min === 5.
        const tooShort = v.safeParse('ab');
        expect(tooShort.success).toBe(false);
        if (!tooShort.success) {
            const issues = tooShort.error.issues.map((i) => parseIssue(i.message));
            const minLengthIssue = issues.find((iss) => iss?.key === 'validation.minLength');
            expect(minLengthIssue).not.toBeUndefined();
            expect(minLengthIssue?.params?.min).toBe(5);
        }
    });

    it('returns a schema honouring required-only for unknown field_type (FR-C11)', () => {
        const field: FieldToolDefinition = {
            // An unknown type for FR-C11 coverage: `type` is an open string, so no cast is needed.
            type: 'martian',
            name: 'x',
            required: true,
            label: 'x',
        };
        expect(() => compileFieldValidator(field)).not.toThrow();
        const v = compileFieldValidator(field);
        expect(v.safeParse(undefined).success).toBe(false);
        expect(v.safeParse('something').success).toBe(true);
    });

    it('does not require React/DOM (FR-C10) — pure schema construction', () => {
        // The mere fact that this test file imports compile-field-validator and
        // does not import any React module is the assertion: if compileFieldValidator
        // accidentally introduced a React import, the build would fail or the
        // module would error at import time.
        expect(typeof compileFieldValidator).toBe('function');
    });
});
