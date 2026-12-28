// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `duration` — the renderer half of the missing-renderers change, and the sharpest of the five: it validated as a NUMBER
 * and rendered as TEXT.
 *
 * The fallback box emitted `event.target.value`, a string. On CREATE the resolver's own
 * `numberFromInput` preprocess coerced it on the way to the payload, so it happened to work; on
 * UPDATE the payload is composed from `form.getValues(...)` — the raw field value — so `30` left
 * the form as `"30"` and the write boundary answered `expected "number"`. Measured on
 * `composeUpdatePayload` in `forms/entity-form-provider.tsx`.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { FieldInput, selectInputRenderer, isDegradedFieldType } from '../../../primitives/field-input.js';
import { DegradedInput } from '../../../primitives/types/degraded.js';
import { DurationInput } from '../../../primitives/types/duration.js';

const timeout: FieldToolDefinition = {
    name: 'timeout',
    type: 'duration',
    required: false,
    label: 'Timeout',
};

const control = (): HTMLInputElement => screen.getByLabelText('Timeout') as HTMLInputElement;

describe('FieldInput — duration', () => {
    it('routes to DurationInput, not the degraded fallback', () => {
        expect(selectInputRenderer(timeout)).toBe(DurationInput);
        expect(selectInputRenderer(timeout)).not.toBe(DegradedInput);
        expect(isDegradedFieldType('duration')).toBe(false);
    });

    it('renders a number control, not a text box', () => {
        render(<FieldInput field={timeout} value={undefined} onChange={vi.fn()} />);
        expect(control().type).toBe('number');
        expect(document.querySelector('input[type="text"]')).toBeNull();
    });

    it('emits a NUMBER — the whole defect, in one assertion', () => {
        const onChange = vi.fn();
        render(<FieldInput field={timeout} value={undefined} onChange={onChange} />);
        fireEvent.change(control(), { target: { value: '30000' } });
        expect(onChange.mock.calls[0]![0]).toBe(30_000);
        expect(typeof onChange.mock.calls[0]![0]).toBe('number');
    });

    it('states the unit where the number is typed', () => {
        // A box with no unit stores thirty milliseconds when the user meant thirty minutes, and
        // nothing anywhere would object: both are valid durations.
        render(<FieldInput field={timeout} value={undefined} onChange={vi.fn()} />);
        expect(screen.getByText('ms')).toBeInTheDocument();
    });

    it('populates from a stored number and emits undefined when cleared', () => {
        const onChange = vi.fn();
        render(<FieldInput field={timeout} value={7_200_000} onChange={onChange} />);
        expect(control().value).toBe('7200000');
        fireEvent.change(control(), { target: { value: '' } });
        expect(onChange.mock.calls[0]![0]).toBeUndefined();
    });

    it('shows nothing for a stored value that is not a number', () => {
        render(<FieldInput field={timeout} value="30000" onChange={vi.fn()} />);
        expect(control().value).toBe('');
    });
});

describe('FieldDisplay — duration', () => {
    it('collapses the span to its largest exact unit, which is where the reading happens', () => {
        const { container, unmount } = render(<FieldDisplay field={timeout} value={7_200_000} />);
        expect(container.textContent).toMatch(/2\s?hr/);
        unmount();

        // One millisecond more is not two hours, and is not shown as two hours.
        const { container: odd } = render(<FieldDisplay field={timeout} value={7_200_001} />);
        expect(odd.textContent).toMatch(/7,200,001\s?ms/);
    });

    it('renders a wrong-shaped stored value rather than reporting it as absent', () => {
        const { container } = render(<FieldDisplay field={timeout} value="7200000" />);
        expect(container.textContent).toBe('7200000');
    });

    it('renders an em-dash for no value', () => {
        const { container } = render(<FieldDisplay field={timeout} value={null} />);
        expect(container.textContent).toBe('—');
    });
});
