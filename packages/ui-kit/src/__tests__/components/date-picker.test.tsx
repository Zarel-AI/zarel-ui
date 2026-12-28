// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { DatePicker } from '../../components/date-picker.js';

describe('DatePicker', () => {
    it('renders the bound date as YYYY-MM-DD in the input', () => {
        // Use the year/month/day constructor (local midnight) so the test
        // is timezone-agnostic. `new Date('2026-04-01T00:00:00Z')` would
        // render as the previous day in any zone west of UTC because the
        // picker reads local-time accessors per `toIsoDate`.
        render(
            <DatePicker
                value={new Date(2026, 3, 1)}
                onChange={() => {}}
            />,
        );
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        expect(input.value).toBe('2026-04-01');
    });

    it('emits a Date instance when the user picks a date', () => {
        const onChange = vi.fn();
        render(<DatePicker value={undefined} onChange={onChange} />);
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: '2026-05-05' } });
        expect(onChange).toHaveBeenCalledTimes(1);
        const [emitted] = onChange.mock.calls[0]!;
        expect(emitted).toBeInstanceOf(Date);
        expect((emitted as Date).toISOString().slice(0, 10)).toBe('2026-05-05');
    });

    it('emits undefined when the user clears the input (FR-E04 critical)', () => {
        const onChange = vi.fn();
        render(<DatePicker value={new Date(2026, 3, 1)} onChange={onChange} />);
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: '' } });
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0]![0]).toBeUndefined();
    });

    it('forwards aria-invalid and aria-describedby', () => {
        render(
            <DatePicker
                value={undefined}
                onChange={() => {}}
                aria-invalid
                aria-describedby="helper-id"
            />,
        );
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(input).toHaveAttribute('aria-describedby', 'helper-id');
    });

    it('disabled blocks interaction', () => {
        render(<DatePicker value={undefined} onChange={() => {}} disabled />);
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        expect(input).toBeDisabled();
    });

    it('renders empty value when given an Invalid Date', () => {
        const invalid = new Date('not-a-date');
        render(<DatePicker value={invalid} onChange={() => {}} />);
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        expect(input.value).toBe('');
    });
});
