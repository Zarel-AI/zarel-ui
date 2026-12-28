// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFormSchema } from '../../forms/compile-form-schema.js';

describe('compileFormSchema', () => {
    it('returns z.object({}) for empty fields without throwing', () => {
        const schema = compileFormSchema([]);
        const result = schema.safeParse({});
        expect(result.success).toBe(true);
    });

    it('composes per-field validators into a single ZodObject', () => {
        const fields: FieldToolDefinition[] = [
            { name: 'title', type: 'string', required: true, constraints: { min_length: 3 } },
            { name: 'count', type: 'number', required: false },
        ];
        // The injected predicate reaches every field the schema compiles, and its verdict lands on
        // the field's own path — the point of composing them into one object.
        const schema = compileFormSchema(fields, {
            deferred: () => [],
            check: (field, value) => (field.name === 'title' && value === 'Hi'
                ? { outcome: 'checked', violations: [{ rule: 'min_length', expected: 3, actual: 2 }] }
                : { outcome: 'checked', violations: [] }),
        });

        expect(schema.safeParse({ title: 'Hello', count: 42 }).success).toBe(true);
        const tooShort = schema.safeParse({ title: 'Hi', count: 1 });
        expect(tooShort.success).toBe(false);
        if (!tooShort.success) {
            expect(tooShort.error.issues[0].path).toEqual(['title']);
        }
    });

    it('rejects records missing required fields with the right ZodIssue path', () => {
        const fields: FieldToolDefinition[] = [
            { name: 'title', type: 'string', required: true },
        ];
        const schema = compileFormSchema(fields);
        const result = schema.safeParse({ title: '' });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].path).toEqual(['title']);
        }
    });

    it('honours each primitive type', () => {
        const fields: FieldToolDefinition[] = [
            { name: 's', type: 'string', required: false },
            { name: 'n', type: 'number', required: false },
            { name: 'b', type: 'boolean', required: false },
            { name: 'e', type: 'enum', required: false, options: ['a', 'b'] },
            { name: 'd', type: 'date', required: false },
        ];
        const schema = compileFormSchema(fields);
        const ok = schema.safeParse({ s: 'x', n: 1, b: true, e: 'a', d: new Date() });
        expect(ok.success).toBe(true);

        const badEnum = schema.safeParse({ s: 'x', n: 1, b: true, e: 'z', d: new Date() });
        expect(badEnum.success).toBe(false);
    });
});
