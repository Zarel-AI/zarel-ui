// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../primitives/field-input.js';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';
import { parseIssue } from '../../i18n/translate-issue.js';
import { reports } from '../validation/constraint-checker-doubles.js';

// SC-008 — story-level smoke check covering the full intrinsic-property surface
// in one render: required + compute + label + description + minLength=3.

const smokeField: FieldToolDefinition = {
    name: 'title',
    type: 'string',
    required: true,
    label: 'X',
    description: 'Y',
    compute: { strategy: 'write', expression: 'x', cache: false },
    constraints: { min_length: 3 },
};

describe('SC-008 smoke (intrinsic-property full coverage)', () => {
    it('FieldInput renders asterisk + read-only + label "X" + helper text "Y"', () => {
        render(<FieldInput field={smokeField} value="ab" onChange={() => {}} />);
        // Asterisk for required
        expect(screen.getByText('*')).toBeInTheDocument();
        // Label "X"
        const input = screen.getByLabelText(/X/) as HTMLInputElement;
        expect(input).toBeInTheDocument();
        // Read-only because of compute (FR-B02): the input is disabled
        expect(input).toBeDisabled();
        // Helper text "Y"
        expect(screen.getByText('Y')).toBeInTheDocument();
        // "computed" badge advertises the read-only status
        expect(screen.getByText('computed')).toBeInTheDocument();
    });

    it('compileFieldValidator rejects a 2-character input', () => {
        const v = compileFieldValidator(smokeField, {
            checkConstraints: reports({ rule: 'min_length', expected: 3, actual: 2 }),
        });
        const result = v.safeParse('ab');
        expect(result.success).toBe(false);
        if (!result.success) {
            const keys = result.error.issues
                .map((i) => parseIssue(i.message)?.key)
                .filter((k): k is string => typeof k === 'string');
            // Either the minLength issue or the required issue — both indicate
            // rejection per FR-C02.
            const matched = keys.some((k) => k === 'validation.minLength' || k === 'validation.required');
            expect(matched).toBe(true);
        }
    });
});
