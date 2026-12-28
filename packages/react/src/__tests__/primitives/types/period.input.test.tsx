// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `period` — the renderer half of the missing-renderers change.
 *
 * The fallback text box emitted the right PRIMITIVE (a period is a string) and the wrong VALUE:
 * nothing said the field wanted `P1Y2M`, so every spelling a person reaches for was refused by
 * `buildPeriod` after the fact. The composite can only emit what the format accepts.
 */
import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { FieldInput, selectInputRenderer, isDegradedFieldType } from '../../../primitives/field-input.js';
import { DegradedInput } from '../../../primitives/types/degraded.js';
import { PeriodInput } from '../../../primitives/types/period.js';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';

const noticeSpan: FieldToolDefinition = {
    name: 'notice_span',
    type: 'period',
    required: false,
    label: 'Notice span',
};

const box = (label: string): HTMLInputElement => screen.getByLabelText(label) as HTMLInputElement;
const lastEmitted = (onChange: ReturnType<typeof vi.fn>): unknown =>
    onChange.mock.calls[onChange.mock.calls.length - 1]![0];

/**
 * A parent that FEEDS THE VALUE BACK, which is how `react-hook-form`'s `Controller` drives a field —
 * and the only arrangement under which this control's two pieces of remembered state can be wrong.
 * With a bare `vi.fn()` the prop never changes, so nothing that keys on a value change runs at all:
 * the sign-memory and zero-span clauses below were green against both of the defects the second
 * review pass measured, and neither is reachable without this.
 */
function Controlled(
    { initial, onChange }: { initial: unknown; onChange: (next: unknown) => void },
): React.JSX.Element {
    const [value, setValue] = React.useState<unknown>(initial);
    return (
        <FieldInput
            field={noticeSpan}
            value={value}
            onChange={(next) => {
                setValue(next);
                onChange(next);
            }}
        />
    );
}

describe('FieldInput — period', () => {
    it('routes to PeriodInput, not the degraded fallback', () => {
        expect(selectInputRenderer(noticeSpan)).toBe(PeriodInput);
        expect(selectInputRenderer(noticeSpan)).not.toBe(DegradedInput);
        expect(isDegradedFieldType('period')).toBe(false);
    });

    it('renders one box per ISO component and no free-text box', () => {
        render(<FieldInput field={noticeSpan} value={undefined} onChange={vi.fn()} />);
        for (const label of ['Years', 'Months', 'Weeks', 'Days']) {
            expect(box(label).type).toBe('number');
        }
        expect(document.querySelector('input[type="text"]')).toBeNull();
    });

    it('names the group, which a <Label htmlFor> on a div cannot do', () => {
        render(<FieldInput field={noticeSpan} value={undefined} onChange={vi.fn()} />);
        expect(screen.getByRole('group', { name: 'Notice span' })).toBeInTheDocument();
    });

    it('populates every component from a stored period', () => {
        render(<FieldInput field={noticeSpan} value="P1Y2M3W4D" onChange={vi.fn()} />);
        expect(box('Years').value).toBe('1');
        expect(box('Months').value).toBe('2');
        expect(box('Weeks').value).toBe('3');
        expect(box('Days').value).toBe('4');
    });

    it('leaves an absent component blank rather than showing a zero nobody entered', () => {
        render(<FieldInput field={noticeSpan} value="P1Y" onChange={vi.fn()} />);
        expect(box('Years').value).toBe('1');
        expect(box('Months').value).toBe('');
    });

    it('emits a period the validator for the same field accepts', () => {
        const onChange = vi.fn();
        render(<FieldInput field={noticeSpan} value={undefined} onChange={onChange} />);
        fireEvent.change(box('Months'), { target: { value: '3' } });

        expect(lastEmitted(onChange)).toBe('P3M');
        expect(compileFieldValidator(noticeSpan).safeParse('P3M').success).toBe(true);
        // The spelling the old text box invited, for contrast.
        expect(compileFieldValidator(noticeSpan).safeParse('3 months').success).toBe(false);
    });

    it('keeps the components it was not asked to change', () => {
        const onChange = vi.fn();
        render(<FieldInput field={noticeSpan} value="P1Y2M" onChange={onChange} />);
        fireEvent.change(box('Days'), { target: { value: '5' } });
        expect(lastEmitted(onChange)).toBe('P1Y2M5D');
    });

    it('emits undefined once every component is empty — a cleared field, not P0D', () => {
        const onChange = vi.fn();
        render(<FieldInput field={noticeSpan} value="P1Y" onChange={onChange} />);
        fireEvent.change(box('Years'), { target: { value: '' } });
        expect(lastEmitted(onChange)).toBeUndefined();
    });

    it('clamps a component that is not a whole count', () => {
        const onChange = vi.fn();
        render(<FieldInput field={noticeSpan} value={undefined} onChange={onChange} />);
        fireEvent.change(box('Years'), { target: { value: '1.9' } });
        expect(lastEmitted(onChange)).toBe('P1Y');
        fireEvent.change(box('Years'), { target: { value: '-3' } });
        // The sign belongs to the whole span, so a negative component is not one.
        expect(lastEmitted(onChange)).toBeUndefined();
    });

    it('round-trips a negative period rather than silently flipping its sign', () => {
        // The clause a magnitude-only control would fail: `-P1D` is a valid stored period, and any
        // keystroke on a control that could not express it would write `P1D` back.
        const onChange = vi.fn();
        render(<FieldInput field={noticeSpan} value="-P1D" onChange={onChange} />);
        const negative = box('Negative');
        expect(negative).toBeChecked();
        fireEvent.change(box('Days'), { target: { value: '2' } });
        expect(lastEmitted(onChange)).toBe('-P2D');

        fireEvent.click(negative);
        expect(lastEmitted(onChange)).toBe('P1D');
    });

    it('does not ERASE a stored zero span — the erasure the sign clause is about, one value along', () => {
        // `P0D` is a valid period and is what `canonicalPeriodString` writes for a zero calendar
        // span, so it is a value a record can hold. Every box parses to zero, so an emit answers
        // `periodText(…) === undefined` — which for any other value means "cleared". The tick
        // therefore writes NOTHING rather than writing that answer.
        const onChange = vi.fn();
        render(<Controlled initial="P0D" onChange={onChange} />);
        fireEvent.click(box('Negative'));
        expect(onChange).not.toHaveBeenCalled();
        expect(box('Negative')).toBeChecked();
        expect(box('Days').value).toBe('0');
    });

    it('lets a stored zero span be CLEARED, by the one gesture that says so', () => {
        // The overshoot the second pass measured: making the tick write `P0D` left no keystroke
        // anywhere in the control that could empty the field, because every box already reads zero.
        const onChange = vi.fn();
        render(<Controlled initial="P0D" onChange={onChange} />);
        fireEvent.change(box('Days'), { target: { value: '' } });
        expect(lastEmitted(onChange)).toBeUndefined();
        expect(box('Days').value).toBe('');
    });

    it('writes a real span from a stored zero span', () => {
        const onChange = vi.fn();
        render(<Controlled initial="P0D" onChange={onChange} />);
        fireEvent.change(box('Weeks'), { target: { value: '3' } });
        expect(lastEmitted(onChange)).toBe('P3W');
    });

    it('shows a stored zero span as a zero, so it does not read as an empty field', () => {
        render(<FieldInput field={noticeSpan} value="P0D" onChange={vi.fn()} />);
        expect(box('Days').value).toBe('0');
        expect(box('Years').value).toBe('');
    });

    it('still clears a NON-zero period once its last component is emptied', () => {
        const onChange = vi.fn();
        render(<Controlled initial="P2D" onChange={onChange} />);
        fireEvent.change(box('Days'), { target: { value: '' } });
        expect(lastEmitted(onChange)).toBeUndefined();
    });

    it('keeps the sign of a stored negative period across the empty state', () => {
        // MEASURED as broken when the sign was re-derived on every value change: clearing the last
        // box emits `undefined`, the prop changes, the sign the user never touched is discarded, and
        // retyping writes a POSITIVE span over a record that stored a negative one.
        const onChange = vi.fn();
        render(<Controlled initial="-P2D" onChange={onChange} />);
        fireEvent.change(box('Days'), { target: { value: '' } });
        expect(lastEmitted(onChange)).toBeUndefined();
        expect(box('Negative')).toBeChecked();
        fireEvent.change(box('Days'), { target: { value: '3' } });
        expect(lastEmitted(onChange)).toBe('-P3D');
    });

    it('keeps a sign ticked on a field whose stored value was null', () => {
        // The same defect from the other end: ticking on a `null` value emits `undefined`, which IS
        // a prop change, so a reset keyed on "the value changed" undid the user's own tick.
        const onChange = vi.fn();
        render(<Controlled initial={null} onChange={onChange} />);
        fireEvent.click(box('Negative'));
        expect(box('Negative')).toBeChecked();
        fireEvent.change(box('Days'), { target: { value: '2' } });
        expect(lastEmitted(onChange)).toBe('-P2D');
    });

    it('drops a remembered sign when the field is handed a value it did not emit', () => {
        // A field instance re-used for a record whose period is empty — a form reset, or a second
        // record in the same mounted form. A tick left over from the last value would make the next
        // count a negative span the user never asked for.
        const onChange = vi.fn();
        const { rerender } = render(<FieldInput field={noticeSpan} value="-P1D" onChange={onChange} />);
        expect(box('Negative')).toBeChecked();

        rerender(<FieldInput field={noticeSpan} value={undefined} onChange={onChange} />);
        expect(box('Negative')).not.toBeChecked();
        fireEvent.change(box('Days'), { target: { value: '2' } });
        expect(lastEmitted(onChange)).toBe('P2D');
    });

    it('remembers a sign ticked BEFORE any component was typed', () => {
        // An all-zero span has no spelling, so a sign read from the value alone would undo its own
        // tick. Same problem, same answer, as the remembered currency code.
        const onChange = vi.fn();
        render(<Controlled initial={undefined} onChange={onChange} />);
        fireEvent.click(box('Negative'));
        // A sign with no component to carry it writes nothing at all.
        expect(onChange).not.toHaveBeenCalled();
        expect(box('Negative')).toBeChecked();

        fireEvent.change(box('Days'), { target: { value: '2' } });
        expect(lastEmitted(onChange)).toBe('-P2D');
        expect(box('Negative')).toBeChecked();
    });
});

describe('FieldDisplay — period', () => {
    it('names every component, in ISO order', () => {
        const { container } = render(<FieldDisplay field={noticeSpan} value="P1Y2M" />);
        expect(container.textContent).toMatch(/1\s?yr/);
        expect(container.textContent).toMatch(/2\s?m/);
    });

    it('renders a wrong-shaped stored value rather than reporting it as absent', () => {
        const { container } = render(<FieldDisplay field={noticeSpan} value="1 year" />);
        expect(container.textContent).toContain('1 year');
    });

    it('renders a stored zero span as a zero, never as a blank cell', () => {
        const { container } = render(<FieldDisplay field={noticeSpan} value="P0D" />);
        expect(container.textContent).toMatch(/^0\s?day/);
    });

    it('renders an em-dash for no value', () => {
        const { container } = render(<FieldDisplay field={noticeSpan} value={undefined} />);
        expect(container.textContent).toBe('—');
    });
});
