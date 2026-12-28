// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * NG-003 QI-009 — registry-exhaustiveness gate (UI half: validator + filters).
 *
 * Both UI dispatch sites are `switch`es with a fallback (degraded), so a missed
 * `datetime` degrades silently. These behavioral probes prove `datetime` routes
 * to its real handler, not the fallback:
 *   - operator-menu: `datetime` yields the date operator menu (before/after/…),
 *     not the two-op degraded menu, and is not classified degraded.
 *   - compile-field-validator: a `datetime` field routes to `buildDate` (rejects
 *     an unparseable moment when required; accepts a valid one) — the degraded
 *     builder would accept any non-empty value.
 */
import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { operatorsForFieldType, isDegradedType } from '../../filters/operator-menu.js';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';

describe('QI-009 datetime registration (UI dispatch sites)', () => {
    it('operator-menu gives datetime the temporal op menu, not the degraded one', () => {
        const ops = operatorsForFieldType('datetime');
        expect(ops).toEqual(operatorsForFieldType('date'));
        expect(ops).toContain('before');
        expect(ops).toContain('after');
        expect(isDegradedType('datetime')).toBe(false);
    });

    it('compile-field-validator routes datetime to buildDate (not the degraded fallback)', () => {
        const field: FieldToolDefinition = {
            name: 'occurred_at', type: 'datetime', required: true, label: 'Occurred at',
        } as FieldToolDefinition;
        const v = compileFieldValidator(field);
        // Degraded builder would accept this non-empty string; the datetime builder
        // rejects it (unparseable → undefined → required).
        expect(v.safeParse('not-a-real-moment').success).toBe(false);
        // Valid moments are accepted, including an RFC 9557 named-zone suffix that
        // `new Date()` alone cannot parse (F4 regression).
        expect(v.safeParse('2026-03-15T10:30:00Z').success).toBe(true);
        expect(v.safeParse('2026-03-18T14:30:00-04:00[America/New_York]').success).toBe(true);
        expect(v.safeParse('2026-11-05T09:00:00[America/New_York]').success).toBe(true);
    });
});
