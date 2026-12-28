// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { FieldInput, isDegradedFieldType } from '../../../primitives/field-input.js';

// FR-A06, FR-A07 — the fallback, whose population is now EMPTY over the field-type vocabulary.
//
// `currency` left it first (see currency.test.tsx), and a later change took the last five: `time`, `period`,
// `duration`, `address` and `geolocation` each have a first-class renderer and a test file of their
// own, and `lint-field-type-has-a-renderer` fails the build if any vocabulary member loses one.
//
// So what is tested here is the case that is LEFT, and it is not debt: a published
// `@zarel-ai/react` running against a newer platform is handed a field type this copy has no case
// for. The two fixtures that used to live here were `address` and `geolocation`, and they were not
// exercising a fallback — the geolocation one pinned `{ lat, lng }` as correct output against a
// `{ latitude, longitude }` primitive, which the write boundary refused every time.

const unknownField: FieldToolDefinition = {
    name: 'exotic',
    type: 'a-type-this-library-has-never-heard-of',
    required: false,
    label: 'Exotic',
};

describe('an unknown field type is degraded', () => {
    it('answers the predicate, so the badge and the fallback agree by construction', () => {
        expect(isDegradedFieldType(unknownField.type)).toBe(true);
        // The complement, and the reason this file no longer carries a list: no vocabulary member
        // answers `true`. One witness of each side is what makes the predicate falsifiable here;
        // the census over all 16 is the gate's job, because this package cannot import the
        // vocabulary (spec-036 FR-001).
        expect(isDegradedFieldType('string')).toBe(false);
    });

    it('renders a text box, and reports an object as JSON rather than [object Object]', () => {
        render(<FieldInput field={unknownField} value={{ a: 1 }} onChange={() => {}} />);
        const input = document.querySelector('input[type="text"]') as HTMLInputElement;
        expect(input).not.toBeNull();
        expect(input.value).toBe('{"a":1}');
    });

    it('displays the value as text', () => {
        const { container } = render(<FieldDisplay field={unknownField} value={{ a: 1 }} />);
        expect(container.textContent).toBe('{"a":1}');
    });

    it('displays an em-dash for no value', () => {
        const { container } = render(<FieldDisplay field={unknownField} value={null} />);
        expect(container.textContent).toBe('—');
    });
});

describe('FieldInput — the dev-mode fallback badge (FR-A07, SC-009)', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('shows the "Shown as text" badge for an unknown type in dev mode', () => {
        // NODE_ENV defaults to "test" under vitest; treat as dev for the badge.
        const { container } = render(
            <FieldInput field={unknownField} value={undefined} onChange={() => {}} />,
        );
        expect(container.textContent).toContain('Shown as text');
    });

    it('hides the badge when NODE_ENV === "production"', () => {
        vi.stubEnv('NODE_ENV', 'production');
        const { container } = render(
            <FieldInput field={unknownField} value={undefined} onChange={() => {}} />,
        );
        expect(container.textContent).not.toContain('Shown as text');
    });

    it('never raises the badge for a type that has a renderer', () => {
        const { container } = render(
            <FieldInput
                field={{ name: 'location', type: 'geolocation', required: false, label: 'Location' }}
                value={undefined}
                onChange={() => {}}
            />,
        );
        expect(container.textContent).not.toContain('Shown as text');
    });

    it('display side never renders the badge (FR-A07)', () => {
        const { container } = render(<FieldDisplay field={unknownField} value={null} />);
        expect(container.textContent).not.toContain('Shown as text');
    });
});
