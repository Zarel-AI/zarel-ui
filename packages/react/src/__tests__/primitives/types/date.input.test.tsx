// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const dueField: FieldToolDefinition = {
    name: 'due_date',
    type: 'date',
    required: false,
    label: 'Due',
};

describe('FieldInput — date', () => {
    it('renders a native date input populated from a Date value', () => {
        const onChange = vi.fn();
        // Use the year/month/day constructor (local midnight) so the
        // assertion is timezone-agnostic. `new Date('2026-04-01T00:00:00Z')`
        // would render as the previous day in any zone west of UTC because
        // the picker reads local-time accessors per `toIsoDate` in
        // the design-system DatePicker (supplied via PrimitivesProvider).
        render(
            <FieldInput
                field={dueField}
                value={new Date(2026, 3, 1)}
                onChange={onChange}
            />,
        );
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        expect(input).not.toBeNull();
        expect(input.value).toBe('2026-04-01');
    });

    it('emits a Date when the user picks a date (FR-A09)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={dueField} value={undefined} onChange={onChange} />);
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: '2026-05-05' } });
        expect(onChange).toHaveBeenCalled();
        const emitted = onChange.mock.calls[0]![0];
        expect(emitted).toBeInstanceOf(Date);
        expect((emitted as Date).toISOString().slice(0, 10)).toBe('2026-05-05');
    });

    it('emits undefined when the user clears the date (FR-E04 critical)', () => {
        const onChange = vi.fn();
        render(
            <FieldInput
                field={dueField}
                value={new Date(2026, 3, 1)}
                onChange={onChange}
            />,
        );
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: '' } });
        expect(onChange.mock.calls[0]![0]).toBeUndefined();
    });
});
