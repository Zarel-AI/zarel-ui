// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `address` — the renderer half of the missing-renderers change.
 *
 * The fallback put `JSON.stringify(value, null, 2)` in a `<Textarea>`, parsed it back on every
 * keystroke, and handed the RAW TEXT to `onChange` whenever the parse failed — so the form asked a
 * person to hand-write JSON and sent half-typed states to the write boundary as a string. The
 * declared primitive is `{ street, city, state?, zip?, country }`
 * (`authoring/packages/contract-model/src/field-types/types/address.ts`).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { FieldInput, selectInputRenderer, isDegradedFieldType } from '../../../primitives/field-input.js';
import { DegradedInput } from '../../../primitives/types/degraded.js';
import { AddressInput } from '../../../primitives/types/address.js';

const billing: FieldToolDefinition = {
    name: 'billing_address',
    type: 'address',
    required: false,
    label: 'Billing address',
};

const stored = { street: '1 Main St', city: 'NYC', state: 'NY', zip: '10001', country: 'US' };
const box = (label: string): HTMLInputElement => screen.getByLabelText(label) as HTMLInputElement;
const lastEmitted = (onChange: ReturnType<typeof vi.fn>): Record<string, unknown> | undefined =>
    onChange.mock.calls[onChange.mock.calls.length - 1]![0] as Record<string, unknown> | undefined;

afterEach(() => {
    vi.restoreAllMocks();
});

describe('FieldInput — address', () => {
    it('routes to AddressInput, not the degraded fallback', () => {
        expect(selectInputRenderer(billing)).toBe(AddressInput);
        expect(selectInputRenderer(billing)).not.toBe(DegradedInput);
        expect(isDegradedFieldType('address')).toBe(false);
    });

    it('renders one box per declared key, and no JSON textarea', () => {
        render(<FieldInput field={billing} value={undefined} onChange={vi.fn()} />);
        for (const label of ['Street', 'City', 'State', 'ZIP', 'Country']) {
            expect(box(label)).toBeInTheDocument();
        }
        expect(document.querySelector('textarea')).toBeNull();
    });

    it('names the group, which a <Label htmlFor> on a div cannot do', () => {
        render(<FieldInput field={billing} value={undefined} onChange={vi.fn()} />);
        expect(screen.getByRole('group', { name: 'Billing address' })).toBeInTheDocument();
    });

    it('populates every part from the stored object', () => {
        render(<FieldInput field={billing} value={stored} onChange={vi.fn()} />);
        expect(box('Street').value).toBe('1 Main St');
        expect(box('City').value).toBe('NYC');
        expect(box('State').value).toBe('NY');
        expect(box('ZIP').value).toBe('10001');
        expect(box('Country').value).toBe('US');
    });

    it('emits the declared object shape, never a JSON string', () => {
        const onChange = vi.fn();
        render(<FieldInput field={billing} value={undefined} onChange={onChange} />);
        fireEvent.change(box('City'), { target: { value: 'NYC' } });
        expect(lastEmitted(onChange)).toEqual({ city: 'NYC' });
    });

    it('DROPS an emptied part rather than storing an empty string', () => {
        // `''` is a string, and the boundary accepts a string: a blank street would be stored as
        // present. Dropping the key is what makes the boundary name it.
        const onChange = vi.fn();
        render(<FieldInput field={billing} value={stored} onChange={onChange} />);
        fireEvent.change(box('State'), { target: { value: '' } });
        const emitted = lastEmitted(onChange)!;
        expect(Object.keys(emitted)).not.toContain('state');
        expect(emitted.city).toBe('NYC');
    });

    it('emits undefined once every part is empty', () => {
        const onChange = vi.fn();
        render(<FieldInput field={billing} value={{ city: 'NYC' }} onChange={onChange} />);
        fireEvent.change(box('City'), { target: { value: '' } });
        expect(lastEmitted(onChange)).toBeUndefined();
    });

    it('keeps a key it does not know about — an edit to one box decides nothing about the rest', () => {
        const onChange = vi.fn();
        render(<FieldInput field={billing} value={{ city: 'NYC', line2: 'Apt 4' }} onChange={onChange} />);
        fireEvent.change(box('Street'), { target: { value: '1 Main St' } });
        expect(lastEmitted(onChange)).toEqual({ city: 'NYC', line2: 'Apt 4', street: '1 Main St' });
    });

    it('does not offer a non-string part back for saving', () => {
        render(<FieldInput field={billing} value={{ street: 12, city: 'NYC' }} onChange={vi.fn()} />);
        expect(box('Street').value).toBe('');
        expect(box('City').value).toBe('NYC');
    });
});

describe('FieldDisplay — address', () => {
    it('reads in postal order, with absent parts closing up', () => {
        const { container } = render(<FieldDisplay field={billing} value={{ street: '1 Main St', city: 'NYC', country: 'US' }} />);
        const lines = [...container.querySelectorAll('span > span')].map((n) => n.textContent);
        expect(lines).toEqual(['1 Main St', 'NYC', 'US']);
    });

    it('joins city, state and zip on one line', () => {
        const { container } = render(<FieldDisplay field={billing} value={stored} />);
        expect(container.textContent).toContain('NYC, NY 10001');
    });

    it('renders a wrong-shaped stored value rather than reporting it as absent', () => {
        const { container } = render(<FieldDisplay field={billing} value={{ line1: '1 Main St' }} />);
        expect(container.textContent).toContain('line1');
    });

    it('renders raw when a declared part is PRESENT and not a string', () => {
        // `{ street: 12, … }` used to render as a tidy `NYC / US` while being unsaveable, with
        // nothing in either view pointing at the street. The rule — a value the boundary would refuse
        // must not read as a clean one — held only when ALL five parts were wrong.
        const { container } = render(
            <FieldDisplay field={billing} value={{ street: 12, city: 'NYC', country: 'US' }} />,
        );
        expect(container.textContent).toContain('12');
        expect(container.textContent).toContain('street');
    });

    it('renders an em-dash for no value', () => {
        const { container } = render(<FieldDisplay field={billing} value={null} />);
        expect(container.textContent).toBe('—');
    });

    it('does not collide when two lines carry the same text', () => {
        // The lines are POSITIONAL, so keying them by their own text made a city-state report
        // "Encountered two children with the same key … the behavior is unsupported". Singapore,
        // Monaco, Luxembourg, Kuwait and Djibouti are all street/city/country repeats.
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { container } = render(
            <FieldDisplay field={billing} value={{ street: 'Singapore', city: 'Singapore', country: 'Singapore' }} />,
        );
        const lines = [...container.querySelectorAll('span > span')].map((n) => n.textContent);
        expect(lines).toEqual(['Singapore', 'Singapore', 'Singapore']);
        expect(errors.mock.calls.map((call) => String(call[0])).join('\n')).not.toContain('same key');
    });
});
