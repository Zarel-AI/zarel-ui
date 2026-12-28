// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';

describe('compileFieldValidator — boolean', () => {
    it('required ⇒ value must be true', () => {
        const field: FieldToolDefinition = {
            name: 'a', type: 'boolean', required: true, label: 'a',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse(true).success).toBe(true);
        expect(v.safeParse(false).success).toBe(false);
    });

    it('not required ⇒ accepts true, false, undefined', () => {
        const field: FieldToolDefinition = {
            name: 'a', type: 'boolean', required: false, label: 'a',
        };
        const v = compileFieldValidator(field);
        expect(v.safeParse(true).success).toBe(true);
        expect(v.safeParse(false).success).toBe(true);
        expect(v.safeParse(undefined).success).toBe(true);
    });
});
