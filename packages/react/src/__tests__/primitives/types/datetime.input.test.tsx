// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const publishedField: FieldToolDefinition = {
    name: 'published_at',
    type: 'datetime',
    required: false,
    label: 'Published At',
};

describe('FieldInput — datetime', () => {
    // Regression: `datetime` had no case in selectInputRenderer and fell through
    // to DegradedInput's bare `<Input type="text">`. It was also absent from
    // DEGRADED_FIELD_TYPES, so no fallback badge warned about it.
    it('renders a datetime-local input, not a bare text box', () => {
        render(<FieldInput field={publishedField} value={undefined} onChange={vi.fn()} />);
        expect(document.querySelector('input[type="datetime-local"]')).not.toBeNull();
        expect(document.querySelector('input[type="text"]')).toBeNull();
    });

    it('populates from a Date value as local wall time', () => {
        // Local-component constructor keeps the assertion timezone-agnostic:
        // the input renders local wall time, so an ISO-Z literal would shift.
        render(
            <FieldInput
                field={publishedField}
                value={new Date(2026, 2, 18, 14, 30)}
                onChange={vi.fn()}
            />,
        );
        const input = document.querySelector('input[type="datetime-local"]') as HTMLInputElement;
        expect(input.value).toBe('2026-03-18T14:30');
    });

    it('strips an RFC 9557 named-zone suffix that new Date() cannot parse', () => {
        render(
            <FieldInput
                field={publishedField}
                value="2026-03-18T14:30:00[America/New_York]"
                onChange={vi.fn()}
            />,
        );
        const input = document.querySelector('input[type="datetime-local"]') as HTMLInputElement;
        // Without the strip, dateFromInput yields null and the field renders empty.
        expect(input.value).not.toBe('');
        expect(input.value.startsWith('2026-03-18')).toBe(true);
    });

    it('emits a Date carrying the time-of-day the user entered', () => {
        const onChange = vi.fn();
        render(<FieldInput field={publishedField} value={undefined} onChange={onChange} />);
        const input = document.querySelector('input[type="datetime-local"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: '2026-05-05T09:15' } });

        const emitted = onChange.mock.calls[0]![0];
        expect(emitted).toBeInstanceOf(Date);
        // The browser hands over local wall time; assert via local accessors so the
        // test does not depend on the runner's zone.
        const d = emitted as Date;
        expect(d.getFullYear()).toBe(2026);
        expect(d.getMonth()).toBe(4);
        expect(d.getDate()).toBe(5);
        expect(d.getHours()).toBe(9);
        expect(d.getMinutes()).toBe(15);
    });

    it('emits undefined when cleared', () => {
        const onChange = vi.fn();
        render(
            <FieldInput
                field={publishedField}
                value={new Date(2026, 2, 18, 14, 30)}
                onChange={onChange}
            />,
        );
        const input = document.querySelector('input[type="datetime-local"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: '' } });
        expect(onChange.mock.calls[0]![0]).toBeUndefined();
    });
});
