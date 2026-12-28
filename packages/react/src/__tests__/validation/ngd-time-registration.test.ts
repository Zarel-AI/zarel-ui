// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * NG-D QI-001 — registry-exhaustiveness gate (UI half: validator + filters) for `time`.
 * Both UI dispatch sites are `switch`es with a degraded fallback, so a missed `time` would
 * degrade silently. These behavioral probes prove `time` routes to its real handler.
 */
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { operatorsForFieldType, defaultOperatorForFieldType, isDegradedType } from '../../filters/operator-menu.js';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';

describe('QI-009 time registration (UI dispatch sites)', () => {
    it('operator-menu gives time the temporal op menu, not the degraded one', () => {
        const ops = operatorsForFieldType('time');
        expect(ops).toEqual(operatorsForFieldType('date'));
        expect(ops).toContain('before');
        expect(ops).toContain('after');
        expect(isDegradedType('time')).toBe(false);
        expect(defaultOperatorForFieldType('time')).toBe('eq');
    });

    it('compile-field-validator routes time to buildTime (not the degraded fallback)', () => {
        const field = { name: 'opens_at', type: 'time', required: true, label: 'Opens at' } as FieldToolDefinition;
        const v = compileFieldValidator(field);
        // Degraded builder would accept this non-empty string; the time builder rejects it.
        expect(v.safeParse('9am').success).toBe(false);
        expect(v.safeParse('24:00:00').success).toBe(false);
        expect(v.safeParse('09:00:00').success).toBe(true);
        expect(v.safeParse('23:59:59.999').success).toBe(true);
        // required → empty rejected
        expect(v.safeParse('').success).toBe(false);
    });
});
