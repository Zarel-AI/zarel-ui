// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * NG-B QI-001 — registry-exhaustiveness gate (UI half) for `period`. Both UI dispatch sites are
 * `switch`es with a fallback, so a missed `period` degrades silently. These probes prove `period`
 * routes to its real handlers: equality-only operators (no total order, not the ordered menu, not
 * the degraded fallback) and a period-format validator.
 */
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { operatorsForFieldType, defaultOperatorForFieldType, isDegradedType } from '../../filters/operator-menu.js';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';

describe('QI-009 period registration (UI dispatch sites)', () => {
    it('operator-menu gives period equality-only operators (no ordered ops, not degraded)', () => {
        const ops = operatorsForFieldType('period');
        expect(ops).toEqual(['eq', 'neq']);
        expect(ops).not.toContain('before'); // no total order
        expect(ops).not.toContain('gt');
        expect(isDegradedType('period')).toBe(false); // intentional surface, not a fallback
        expect(defaultOperatorForFieldType('period')).toBe('eq');
    });

    it('compile-field-validator routes period to buildPeriod (not the degraded fallback)', () => {
        const field = { name: 'span', type: 'period', required: true, label: 'Span' } as FieldToolDefinition;
        const v = compileFieldValidator(field);
        expect(v.safeParse('P1M').success).toBe(true);
        expect(v.safeParse('P1Y6M').success).toBe(true);
        expect(v.safeParse('PT3H').success).toBe(false); // time part rejected
        expect(v.safeParse('1M').success).toBe(false);
        expect(v.safeParse('').success).toBe(false); // required
    });
});
