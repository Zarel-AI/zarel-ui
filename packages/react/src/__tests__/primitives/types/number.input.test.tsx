// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const priceField: FieldToolDefinition = {
    name: 'price',
    type: 'number',
    required: false,
    label: 'Price',
};

describe('FieldInput — number', () => {
    it('renders a numeric input', () => {
        const onChange = vi.fn();
        render(<FieldInput field={priceField} value={42} onChange={onChange} />);
        const input = screen.getByLabelText(/Price/) as HTMLInputElement;
        expect(input.type).toBe('number');
        expect(input.value).toBe('42');
    });

    it('coerces numeric input to a number on change (FR-A09)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={priceField} value={undefined} onChange={onChange} />);
        const input = screen.getByLabelText(/Price/) as HTMLInputElement;
        fireEvent.change(input, { target: { value: '42' } });
        expect(onChange).toHaveBeenLastCalledWith(42);
    });

    it('emits undefined when the user clears the input (FR-C03)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={priceField} value={42} onChange={onChange} />);
        const input = screen.getByLabelText(/Price/) as HTMLInputElement;
        fireEvent.change(input, { target: { value: '' } });
        expect(onChange).toHaveBeenLastCalledWith(undefined);
    });
});
