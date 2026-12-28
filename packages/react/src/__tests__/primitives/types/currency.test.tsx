// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `currency` — the four defects it shipped with, one clause each.
 *
 * The stored primitive is `{ amount: number, currency_code: string }`: `field-types/types/currency.ts`
 * requires both keys, and `record-validation` canonicalizes only TEMPORAL types, so nothing repairs
 * a partial value on the way in. Every fixture here uses that shape and the real declaration key
 * (`config.default_currency`, which `currency`'s `DeclarationValidatable` requires) — the fixture
 * this replaces used `config.currency_code` and a bare number, neither of which the platform can
 * produce or accept.
 */

import { describe, it, expect, vi, type Mock } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { FieldInput } from '../../../primitives/field-input.js';
import { isDegradedFieldType } from '../../../primitives/field-input.js';
import { compileFieldValidator } from '../../../validation/compile-field-validator.js';

const field: FieldToolDefinition = {
    name: 'amount',
    type: 'currency',
    required: false,
    label: 'Amount',
    config: { default_currency: 'USD' },
};

/** A field whose declaration names no default — invalid at publish, so a UI-only corner case. */
const undeclared: FieldToolDefinition = { ...field, config: {} };

const stored = { amount: 42.5, currency_code: 'USD' };

describe('currency display', () => {
    it('renders the amount and the code from the stored object', () => {
        // DEFECT 3: the degraded branch read the amount with `numberFromInput`, which returns
        // undefined for an object, then fell through to `stringFromInput(value)` — so a perfectly
        // good record rendered as "[object Object]".
        const { container } = render(<FieldDisplay field={field} value={stored} />);
        expect(container.textContent).toContain('42.5');
        expect(container.textContent).toContain('USD');
        expect(container.textContent).not.toContain('[object Object]');
    });

    it('shows the code the VALUE carries, not the declaration, when they differ', () => {
        // A record written under EUR must keep reading EUR after the contract's default changes;
        // relabelling it from the declaration would misstate a stored amount.
        const { container } = render(
            <FieldDisplay field={field} value={{ amount: 10, currency_code: 'EUR' }} />,
        );
        expect(container.textContent).toContain('EUR');
        expect(container.textContent).not.toContain('USD');
    });

    it('falls back to the declared default when a value carries no code', () => {
        const { container } = render(<FieldDisplay field={field} value={{ amount: 10 }} />);
        expect(container.textContent).toContain('USD');
    });

    it('renders an em-dash for an absent value rather than a stray code', () => {
        const { container } = render(<FieldDisplay field={field} value={null} />);
        expect(container.textContent).not.toContain('USD');
    });

    it('shows a malformed value instead of hiding it behind an em-dash', () => {
        // A bare number is what a seed, an import, or any writer bypassing the write boundary can
        // leave behind — and what this dashboard itself emitted until now. An operator triaging a
        // repair queue has to be able to tell "no value" from "a value in the wrong shape"; the
        // first version of this component rendered an em-dash for both.
        const { container } = render(<FieldDisplay field={field} value={42.5} />);
        expect(container.textContent).toContain('42.5');
    });
});

describe('currency input', () => {
    const renderInput = (value: unknown, def: FieldToolDefinition = field): Mock => {
        const onChange = vi.fn();
        render(<FieldInput field={def} value={value} onChange={onChange} />);
        return onChange;
    };

    it('shows the stored amount when editing an existing value', () => {
        // DEFECT 2: the amount box was EMPTY on every edit, because `numberFromInput` cannot read
        // an object — so saving the form silently blanked the field the user never touched.
        renderInput(stored);
        expect(screen.getByRole('spinbutton')).toHaveValue(42.5);
    });

    it('emits the WHOLE primitive, never a bare number', () => {
        // DEFECT 1, the one that made the field unsaveable: a bare number is answered by
        // `expected "object { amount, currency_code }", got "number"`.
        const onChange = renderInput(stored);
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '99.25' } });
        expect(onChange).toHaveBeenCalledWith({ amount: 99.25, currency_code: 'USD' });
    });

    it('carries the existing value\'s code forward on edit rather than the declared default', () => {
        const onChange = renderInput({ amount: 10, currency_code: 'EUR' });
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '11' } });
        expect(onChange).toHaveBeenCalledWith({ amount: 11, currency_code: 'EUR' });
    });

    it('clears to undefined rather than to a zero-amount object', () => {
        const onChange = renderInput(stored);
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '' } });
        expect(onChange).toHaveBeenCalledWith(undefined);
    });

    it('keeps the value\'s code across a CLEARED amount — no silent re-denomination', () => {
        // The gap the first version had: clear emits `undefined`, which erased the code too, so
        // retyping resolved it from the DECLARATION. A record written in EUR came back as USD once
        // the contract's default had changed — silently re-denominating a stored amount. The
        // earlier tests only covered edit-in-place, which is why this passed review and not reality.
        const onChange = vi.fn();
        const { rerender } = render(
            <FieldInput field={field} value={{ amount: 10, currency_code: 'EUR' }} onChange={onChange} />,
        );
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '' } });
        expect(onChange).toHaveBeenCalledWith(undefined);

        // The controlled value really does become undefined between the two keystrokes.
        rerender(<FieldInput field={field} value={undefined} onChange={onChange} />);
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '11' } });
        expect(onChange).toHaveBeenLastCalledWith({ amount: 11, currency_code: 'EUR' });
    });

    it('omits `currency_code` when nothing declares one, so the server names the missing key', () => {
        // Publish requires `config.default_currency`, so this is unreachable through a valid
        // contract. Emitting `currency_code: ''` would store a non-ISO code; emitting a bare
        // number would make the 422 name the field's whole type instead of the absent key.
        const onChange = renderInput({ amount: 5 }, undeclared);
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '7' } });
        expect(onChange).toHaveBeenCalledWith({ amount: 7 });
    });

    it('shows no code badge when nothing declares one', () => {
        renderInput({ amount: 5 }, undeclared);
        expect(screen.queryByText('USD')).toBeNull();
    });
});

describe('the currency validator', () => {
    // `currency` used to route to `buildDegraded`, whose own test asserted it "accepts any value" —
    // so while the input was emitting an unsaveable shape, the validator was pinned to allow it.
    const compile = (required: boolean): ReturnType<typeof compileFieldValidator> =>
        compileFieldValidator({ ...field, required });

    it('accepts the stored primitive', () => {
        expect(compile(false).safeParse(stored).success).toBe(true);
    });

    it('rejects a bare number — the shape the form used to emit', () => {
        expect(compile(false).safeParse(42.5).success).toBe(false);
    });

    it('rejects an object with a non-numeric amount', () => {
        expect(compile(false).safeParse({ amount: 'lots', currency_code: 'USD' }).success).toBe(false);
    });

    it('accepts absence when not required and rejects it when required', () => {
        expect(compile(false).safeParse(undefined).success).toBe(true);
        expect(compile(true).safeParse(undefined).success).toBe(false);
    });

    it('leaves `currency_code` to the server rather than blocking the form', () => {
        // The code comes from the DECLARATION, not from user input, so a missing one is a contract
        // defect the user cannot fix from the form. ADR-0045 §3: the write boundary is the
        // enforcement boundary.
        expect(compile(false).safeParse({ amount: 5 }).success).toBe(true);
    });
});

describe('currency is no longer a degraded type', () => {
    it('is absent from the degraded set, so no "Shown as text" badge is shown for it', () => {
        // The complement of the two clauses above: while `currency` was in this set the dashboard
        // told a developer the field was an unimplemented fallback, which it now is not.
        expect(isDegradedFieldType('currency')).toBe(false);
        // Non-vacuity — the predicate can still answer `true`. It no longer answers it for any
        // VOCABULARY member (a later change gave the last five a renderer, and
        // `lint-field-type-has-a-renderer` holds the census at 0), so the witness is a type the
        // server could send that this copy of the library has no case for.
        expect(isDegradedFieldType('a-type-this-library-has-never-heard-of')).toBe(true);
    });
});
