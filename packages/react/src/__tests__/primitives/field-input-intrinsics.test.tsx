// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../primitives/field-input.js';

describe('FieldInput intrinsics (FR-B01..FR-B08)', () => {
    it('renders an asterisk on the label when field.required is true (FR-B01)', () => {
        const onChange = vi.fn();
        const required: FieldToolDefinition = {
            name: 'title', type: 'string', required: true, label: 'Title',
        };
        render(<FieldInput field={required} value="" onChange={onChange} />);
        expect(screen.getByText('*')).toBeInTheDocument();
    });

    it('does NOT render an asterisk when field.required is false', () => {
        const optional: FieldToolDefinition = {
            name: 'title', type: 'string', required: false, label: 'Title',
        };
        render(<FieldInput field={optional} value="" onChange={() => {}} />);
        expect(screen.queryByText('*')).not.toBeInTheDocument();
    });

    it('forces read-only when field.compute is set, ignoring disabled (FR-B02, FR-B06 spec scenario 4)', async () => {
        const computed: FieldToolDefinition = {
            name: 'total',
            type: 'number',
            required: false,
            label: 'Total',
            compute: { strategy: 'write', expression: 'price * qty', cache: false },
        };
        const onChange = vi.fn();
        const user = userEvent.setup();
        render(<FieldInput field={computed} value={42} onChange={onChange} />);
        const input = screen.getByLabelText(/Total/) as HTMLInputElement;
        // The input is disabled (intrinsic readonly) regardless of caller's disabled prop.
        expect(input).toBeDisabled();
        await user.type(input, '99');
        expect(onChange).not.toHaveBeenCalled();
        // A "computed" badge advertises the read-only state visually.
        expect(screen.getByText('computed')).toBeInTheDocument();
    });

    it('compute readonly cannot be overridden by disabled=false', () => {
        const computed: FieldToolDefinition = {
            name: 'total', type: 'number', required: false, label: 'Total',
            compute: { strategy: 'write', expression: 'a + b', cache: true },
        };
        render(<FieldInput field={computed} value={1} onChange={() => {}} disabled={false} />);
        expect(screen.getByLabelText(/Total/)).toBeDisabled();
    });

    it('uses labelOverride in place of field.label when provided (FR-B03)', () => {
        const field: FieldToolDefinition = {
            name: 'x', type: 'string', required: false, label: 'Original',
        };
        render(<FieldInput field={field} value="" onChange={() => {}} labelOverride="Custom" />);
        expect(screen.getByLabelText(/Custom/)).toBeInTheDocument();
        expect(screen.queryByText('Original')).not.toBeInTheDocument();
    });

    it('does NOT call compileFieldValidator internally — error is the only source of error text (FR-B08)', () => {
        const field: FieldToolDefinition = {
            name: 'title', type: 'string', required: true, label: 'Title',
            constraints: { min_length: 3 },
        };
        // Pass an empty string with no error prop. If the component validated
        // internally, it would surface "Required" or a minLength error.
        render(<FieldInput field={field} value="" onChange={() => {}} />);
        expect(screen.queryByText(/Required/)).not.toBeInTheDocument();
        expect(screen.queryByText(/at least 3/)).not.toBeInTheDocument();
    });
});
