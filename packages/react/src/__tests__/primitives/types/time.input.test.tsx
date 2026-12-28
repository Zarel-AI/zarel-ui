// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `time` — the renderer half of the missing-renderers change.
 *
 * `selectInputRenderer` had no case for it, so the field edited as a bare `<Input type="text">`
 * while `buildTime` demanded `HH:mm:ss` with the parts range-guarded. Nothing in the form said so,
 * which made every natural spelling — `9am`, `09:00`, `9:00:00` — a value the form's own validator
 * refused after the fact.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { FieldInput, selectInputRenderer, isDegradedFieldType } from '../../../primitives/field-input.js';
import { DegradedInput } from '../../../primitives/types/degraded.js';
import { TimeInput, timeFromControl } from '../../../primitives/types/time.js';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';

const opensAt: FieldToolDefinition = {
    name: 'opens_at',
    type: 'time',
    required: false,
    label: 'Opens at',
};

const control = (): HTMLInputElement => {
    const input = document.querySelector('input[type="time"]');
    if (input === null) throw new Error('no time control rendered');
    return input as HTMLInputElement;
};

describe('FieldInput — time', () => {
    it('routes to TimeInput, not the degraded fallback', () => {
        expect(selectInputRenderer(opensAt)).toBe(TimeInput);
        expect(selectInputRenderer(opensAt)).not.toBe(DegradedInput);
        expect(isDegradedFieldType('time')).toBe(false);
    });

    it('renders a time control that offers seconds, not a text box', () => {
        render(<FieldInput field={opensAt} value={undefined} onChange={vi.fn()} />);
        // `step` is what makes the control offer SECONDS; without it a browser hands back `HH:mm`,
        // which is not a storable `time`. It is derived from the value's precision — see below.
        expect(control()).toHaveAttribute('step', '1');
        expect(document.querySelector('input[type="text"]')).toBeNull();
    });

    it('populates from the stored canonical form, fraction included', () => {
        render(<FieldInput field={opensAt} value="09:30:00.500" onChange={vi.fn()} />);
        expect(control().value).toBe('09:30:00.500');
    });

    it('offers the precision the value carries, so a fraction is not lost to the first edit', () => {
        // A fixed `step="1"` offers seconds and nothing finer: the stored `09:30:00.500` — the
        // server's canonical form for a fractional time — was off-step (`stepMismatch`, so
        // `:invalid`) and any edit emitted `09:30:00`, discarding the half-second the parser and the
        // formatter both go out of their way to keep.
        const { unmount } = render(<FieldInput field={opensAt} value="09:30:00.500" onChange={vi.fn()} />);
        expect(control().step).toBe('0.001');
        expect(control().validity.stepMismatch).toBe(false);
        unmount();

        // …and it does not INVENT precision: a whole-second value keeps the plain seconds control.
        render(<FieldInput field={opensAt} value="09:30:00" onChange={vi.fn()} />);
        expect(control().step).toBe('1');
    });

    it('shows nothing for a stored value that is not a time-of-day', () => {
        // The control cannot hold it, and the read view is where it stays visible — see the
        // FieldDisplay clause below. Putting it in the box would offer it back for saving.
        render(<FieldInput field={opensAt} value="9am" onChange={vi.fn()} />);
        expect(control().value).toBe('');
    });

    it('emits the seconds a minutes-only control did not offer', () => {
        expect(timeFromControl('09:30')).toBe('09:30:00');
        expect(timeFromControl('09:30:45')).toBe('09:30:45');
        expect(timeFromControl('09:30:45.250')).toBe('09:30:45.250');
    });

    it('passes a value it does not recognize through UNCHANGED', () => {
        // So the validator says what is wrong where the user can read it. Emitting `undefined`
        // would empty the field and raise nothing.
        expect(timeFromControl('nonsense')).toBe('nonsense');
        expect(timeFromControl('')).toBeUndefined();
    });

    it('emits what the validator for the same field accepts', () => {
        const onChange = vi.fn();
        render(<FieldInput field={opensAt} value={undefined} onChange={onChange} />);
        fireEvent.change(control(), { target: { value: '09:30' } });

        const emitted = onChange.mock.calls[0]![0];
        expect(emitted).toBe('09:30:00');
        // The joint clause, and the one the defect failed: the box and the validator now read one
        // definition of the format. `09:30` — what a control without `step` produces — does not.
        expect(compileFieldValidator(opensAt).safeParse(emitted).success).toBe(true);
        expect(compileFieldValidator(opensAt).safeParse('09:30').success).toBe(false);
    });

    it('emits undefined when cleared', () => {
        const onChange = vi.fn();
        render(<FieldInput field={opensAt} value="09:30:00" onChange={onChange} />);
        fireEvent.change(control(), { target: { value: '' } });
        expect(onChange.mock.calls[0]![0]).toBeUndefined();
    });

    it('is reachable by its label', () => {
        render(<FieldInput field={opensAt} value={undefined} onChange={vi.fn()} />);
        expect(screen.getByLabelText('Opens at')).toBe(control());
    });
});

describe('FieldDisplay — time', () => {
    it('renders the wall clock at the precision stored', () => {
        const { container, unmount } = render(<FieldDisplay field={opensAt} value="09:30:00" />);
        expect(container.textContent).toContain('09:30');
        expect(container.textContent).not.toContain('09:30:00');
        unmount();

        const withSeconds = render(<FieldDisplay field={opensAt} value="09:30:45" />);
        expect(withSeconds.container.textContent).toContain('09:30:45');
    });

    it('renders a wrong-shaped stored value rather than reporting it as absent', () => {
        const { container } = render(<FieldDisplay field={opensAt} value="9am" />);
        expect(container.textContent).toContain('9am');
    });

    it('renders an em-dash for no value', () => {
        const { container } = render(<FieldDisplay field={opensAt} value={null} />);
        expect(container.textContent).toBe('—');
    });
});
