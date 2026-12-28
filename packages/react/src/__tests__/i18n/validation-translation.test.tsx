// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T059 — FR-009a (library auto-translates inside form components)
// and FR-009b (structured {key, params} shape is publicly exposed).

import { describe, expect, test } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';
import { parseIssue, translateIssue } from '../../i18n/translate-issue.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import type { I18nContextValue } from '../../i18n/i18n-context.js';
import { reports } from '../validation/constraint-checker-doubles.js';

function makeT(locale: 'en' | 'es'): I18nContextValue['t'] {
    return (key, vars) => {
        const tmpl = defaultMessages[locale][key];
        if (tmpl === undefined) return key;
        return tmpl.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_m, n) => {
            const v = vars?.[n as string];
            return v === undefined ? `{${n}}` : String(v);
        });
    };
}

const minLenField: FieldToolDefinition = {
    name: 'title',
    type: 'string',
    label: 'Title',
    required: true,
    constraints: { min_length: 5 },
} as FieldToolDefinition;

// The RULE is the registry's (spec 20260818-injected-constraint-checker); what this file is about
// is the lifecycle from a reported violation to translated text, so the verdict is injected.
const checkConstraints = reports({ rule: 'min_length', expected: 5, actual: 3 });

describe('validation issue lifecycle (FR-009 / FR-009a / FR-009b)', () => {
    test('compileFieldValidator emits a structured ValidationIssue', () => {
        const schema = compileFieldValidator(minLenField, { checkConstraints });
        const result = schema.safeParse('abc');
        expect(result.success).toBe(false);
        if (result.success) return;
        const message = result.error.issues[0].message;
        const issue = parseIssue(message);
        expect(issue).not.toBeNull();
        expect(issue?.key).toBe('validation.minLength');
        expect(issue?.params).toEqual({ min: 5 });
    });

    test('translateIssue produces Spanish text under locale=es', () => {
        const schema = compileFieldValidator(minLenField, { checkConstraints });
        const result = schema.safeParse('abc');
        if (result.success) throw new Error('expected failure');
        const text = translateIssue(result.error.issues[0].message, makeT('es'));
        expect(text).toBe('Debe tener al menos 5 caracteres');
    });

    test('translateIssue produces English text under locale=en', () => {
        const schema = compileFieldValidator(minLenField, { checkConstraints });
        const result = schema.safeParse('abc');
        if (result.success) throw new Error('expected failure');
        const text = translateIssue(result.error.issues[0].message, makeT('en'));
        expect(text).toBe('Must be at least 5 characters');
    });

    test('translateIssue passes plain strings through unchanged (host-extended schemas)', () => {
        const plain = 'a host-supplied untranslated string';
        expect(translateIssue(plain, makeT('en'))).toBe(plain);
    });
});
