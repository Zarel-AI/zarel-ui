// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `geolocation` — the renderer half of the missing-renderers change, and the one that could NEVER be saved.
 *
 * The fallback parsed a `lat,lng` text box and emitted `{ lat, lng }` — two keys the type does not
 * have — so a user who entered a perfectly good coordinate got
 * `expected "number (latitude)", got "undefined"` from the write boundary. The declared primitive is
 * `{ latitude, longitude }` (`authoring/packages/contract-model/src/field-types/types/geolocation.ts`),
 * and nothing on the client objected first: `compileFieldValidator` routed the type to the degraded
 * builder, which accepts any value (it has its own shape check of its own now).
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { FieldInput, selectInputRenderer, isDegradedFieldType } from '../../../primitives/field-input.js';
import { DegradedInput } from '../../../primitives/types/degraded.js';
import { GeolocationInput } from '../../../primitives/types/geolocation.js';

const location: FieldToolDefinition = {
    name: 'location',
    type: 'geolocation',
    required: false,
    label: 'Location',
};

const box = (label: string): HTMLInputElement => screen.getByLabelText(label) as HTMLInputElement;
const lastEmitted = (onChange: ReturnType<typeof vi.fn>): Record<string, unknown> | undefined =>
    onChange.mock.calls[onChange.mock.calls.length - 1]![0] as Record<string, unknown> | undefined;

describe('FieldInput — geolocation', () => {
    it('routes to GeolocationInput, not the degraded fallback', () => {
        expect(selectInputRenderer(location)).toBe(GeolocationInput);
        expect(selectInputRenderer(location)).not.toBe(DegradedInput);
        expect(isDegradedFieldType('geolocation')).toBe(false);
    });

    it('renders a number box per coordinate, stepped for decimals', () => {
        render(<FieldInput field={location} value={undefined} onChange={vi.fn()} />);
        for (const label of ['Latitude', 'Longitude']) {
            expect(box(label).type).toBe('number');
            // The default step is 1, which would mark every real latitude out of step.
            expect(box(label)).toHaveAttribute('step', 'any');
        }
        // The WGS84 range, stated where a person reads it. An affordance, not enforcement: React
        // reads `event.target.value` whatever the control thinks of it.
        expect(box('Latitude')).toHaveAttribute('min', '-90');
        expect(box('Latitude')).toHaveAttribute('max', '90');
        expect(box('Longitude')).toHaveAttribute('min', '-180');
        expect(box('Longitude')).toHaveAttribute('max', '180');
        expect(document.querySelector('input[type="text"]')).toBeNull();
    });

    it('names the group, which a <Label htmlFor> on a div cannot do', () => {
        render(<FieldInput field={location} value={undefined} onChange={vi.fn()} />);
        expect(screen.getByRole('group', { name: 'Location' })).toBeInTheDocument();
    });

    it('emits the DECLARED keys — the regression this type shipped with', () => {
        const onChange = vi.fn();
        // The value is fed back the way the form feeds it back, one box at a time: the second
        // coordinate is composed onto the object the first one produced, not onto a blank.
        const { rerender } = render(<FieldInput field={location} value={undefined} onChange={onChange} />);
        fireEvent.change(box('Latitude'), { target: { value: '40.712776' } });
        rerender(<FieldInput field={location} value={lastEmitted(onChange)} onChange={onChange} />);
        fireEvent.change(box('Longitude'), { target: { value: '-74.005974' } });

        const emitted = lastEmitted(onChange)!;
        expect(emitted).toEqual({ latitude: 40.712776, longitude: -74.005974 });
        expect(Object.keys(emitted)).not.toContain('lat');
        expect(Object.keys(emitted)).not.toContain('lng');
    });

    it('REPLACES a value written under the fallback keys instead of carrying them along', () => {
        // The repair path for the defect this type shipped with. Copying unknown keys forward — which
        // is right for an address, whose shape can plausibly grow — left `{ lat, lng }` in the stored
        // jsonb for good here: the validator only checks the two declared keys, and the read view
        // would never show the leftovers again.
        const onChange = vi.fn();
        const { rerender } = render(
            <FieldInput field={location} value={{ lat: 40.71, lng: -74 }} onChange={onChange} />,
        );
        fireEvent.change(box('Latitude'), { target: { value: '40.712776' } });
        rerender(<FieldInput field={location} value={lastEmitted(onChange)} onChange={onChange} />);
        fireEvent.change(box('Longitude'), { target: { value: '-74.005974' } });

        expect(lastEmitted(onChange)).toEqual({ latitude: 40.712776, longitude: -74.005974 });
    });

    it('emits numbers, not the strings the box produced', () => {
        const onChange = vi.fn();
        render(<FieldInput field={location} value={undefined} onChange={onChange} />);
        fireEvent.change(box('Latitude'), { target: { value: '40.712776' } });
        expect(typeof lastEmitted(onChange)!.latitude).toBe('number');
    });

    it('populates both boxes from the stored object, to full precision', () => {
        render(
            <FieldInput
                field={location}
                value={{ latitude: 40.712776, longitude: -74.005974 }}
                onChange={vi.fn()}
            />,
        );
        // Not `formatNumber`: `Intl` would round this to three fraction digits, which is two
        // different places forty metres apart rendered as one.
        expect(box('Latitude').value).toBe('40.712776');
        expect(box('Longitude').value).toBe('-74.005974');
    });

    it('drops a coordinate that is not a number rather than storing the text', () => {
        const onChange = vi.fn();
        render(<FieldInput field={location} value={{ latitude: 40.7, longitude: -74 }} onChange={onChange} />);
        fireEvent.change(box('Latitude'), { target: { value: 'north' } });
        const emitted = lastEmitted(onChange)!;
        expect(Object.keys(emitted)).not.toContain('latitude');
        expect(emitted.longitude).toBe(-74);
    });

    it('emits undefined once both coordinates are empty', () => {
        const onChange = vi.fn();
        render(<FieldInput field={location} value={{ latitude: 40.7 }} onChange={onChange} />);
        fireEvent.change(box('Latitude'), { target: { value: '' } });
        expect(lastEmitted(onChange)).toBeUndefined();
    });
});

describe('FieldDisplay — geolocation', () => {
    it('renders the pair', () => {
        const { container } = render(
            <FieldDisplay field={location} value={{ latitude: 40.712776, longitude: -74.005974 }} />,
        );
        expect(container.textContent).toBe('40.712776, -74.005974');
    });

    it('renders a HALF coordinate raw rather than printing a bare trailing comma', () => {
        // A value this very input can emit: `emit` drops a key whose box is not a number. The form
        // refuses to submit it now, but a value written elsewhere can still be one.
        const { container } = render(<FieldDisplay field={location} value={{ latitude: 40.7 }} />);
        expect(container.textContent).not.toMatch(/,\s*$/);
        expect(container.textContent).toContain('latitude');
    });

    it('shows a value written under the fallback keys for what it is', () => {
        // The read view is what tells an operator a record carries `{ lat, lng }` — rendering an
        // em-dash, or the coordinates as if the keys were right, would hide it.
        const { container } = render(<FieldDisplay field={location} value={{ lat: 40.71, lng: -74 }} />);
        expect(container.textContent).toContain('lat');
    });

    it('renders an em-dash for no value', () => {
        const { container } = render(<FieldDisplay field={location} value={undefined} />);
        expect(container.textContent).toBe('—');
    });
});
