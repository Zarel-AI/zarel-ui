// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * QI-001 (reference-input-picker) — reference input is resolved through exactly
 * one path: the field-input router maps `reference` to `ReferenceInput`, never to
 * the degraded read-only input, and `reference` is no longer a degraded field type.
 * (Extended to `reference[]` in US2 / T017.)
 */

import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { selectInputRenderer } from '../../primitives/field-input.js';
import { ReferenceInput } from '../../primitives/types/reference-input.js';
import { DegradedInput } from '../../primitives/types/degraded.js';
import { isDegradedFieldType } from '../../primitives/field-input.js';

const field = (type: string): FieldToolDefinition => ({ name: 'ref', type, required: false });

describe('QI-001 — reference input routing', () => {
    it('routes `reference` and `reference[]` to ReferenceInput (never DegradedInput)', () => {
        expect(selectInputRenderer(field('reference'))).toBe(ReferenceInput);
        expect(selectInputRenderer(field('reference[]'))).toBe(ReferenceInput);
        expect(selectInputRenderer(field('reference'))).not.toBe(DegradedInput);
        expect(selectInputRenderer(field('reference[]'))).not.toBe(DegradedInput);
    });

    it('neither `reference` nor `reference[]` is a degraded field type', () => {
        expect(isDegradedFieldType('reference')).toBe(false);
        expect(isDegradedFieldType('reference[]')).toBe(false);
    });
});
