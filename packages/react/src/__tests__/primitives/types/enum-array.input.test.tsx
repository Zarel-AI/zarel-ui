// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `enum[]` — the closed value LIST, at the form (spec `20260818-132747-closed-set-field-type`,
 * FR-009 / T054).
 *
 * The regression this exists for is the one three other types shipped: with no case in
 * `selectInputRenderer` the type falls through to `DegradedInput` and edits as a plain TEXT
 * BOX, so a human types `["dev","prod"]` and the write boundary refuses it. That is the defect
 * this whole spec closes, reintroduced one layer up.
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput, selectInputRenderer, isDegradedFieldType } from '../../../primitives/field-input.js';
import { DegradedInput } from '../../../primitives/types/degraded.js';
import { EnumArrayInput } from '../../../primitives/types/enum-array.js';

const environmentsField: FieldToolDefinition = {
    name: 'allowed_environments',
    type: 'enum[]',
    required: false,
    label: 'Environments',
    options: ['dev', 'staging', 'prod'],
    values: { dev: 'Development', staging: 'Staging', prod: 'Production' },
};

describe('FieldInput — enum[]', () => {
    it('is FIRST-CLASS, not the degraded text box', () => {
        expect(selectInputRenderer(environmentsField)).toBe(EnumArrayInput);
        expect(selectInputRenderer(environmentsField)).not.toBe(DegradedInput);
        expect(isDegradedFieldType('enum[]')).toBe(false);
    });

    it('renders one checkbox per declared option, LABELLED, with the current items checked', () => {
        render(<FieldInput field={environmentsField} value={['prod']} onChange={() => {}} />);
        // Through the contract's per-member labels — the reason they were authored in every
        // locale. A raw `self_hosted` on a form is the same defect as one on a pricing page.
        expect(screen.getByRole('checkbox', { name: 'Development' })).not.toBeChecked();
        expect(screen.getByRole('checkbox', { name: 'Production' })).toBeChecked();
    });

    it('the checkbox GROUP has an accessible name', () => {
        // `FieldInput` renders `<Label htmlFor={fieldId}>`, which is inert against a `<div>`,
        // so without the group naming itself a screen-reader user tabbing in hears three option
        // labels and no field name. That it names itself with a `labelOverride` is
        // `field-group.input.test.tsx`.
        render(<FieldInput field={environmentsField} value={[]} onChange={() => {}} />);
        expect(screen.getByRole('group', { name: 'Environments' })).toBeInTheDocument();
    });

    it('emits a LIST, never a string', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={environmentsField} value={[]} onChange={onChange} />);
        await user.click(screen.getByRole('checkbox', { name: 'Staging' }));
        expect(onChange).toHaveBeenLastCalledWith(['staging']);
    });

    it('APPENDS rather than rebuilding — checking a box must not reorder what is there', async () => {
        // The obvious implementation rebuilds the value from the declared `options` order,
        // which would silently SORT the field. `['prod','dev']` and `['dev','prod']` are
        // different values, so that is an edit the user did not make.
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={environmentsField} value={['prod', 'dev']} onChange={onChange} />);
        await user.click(screen.getByRole('checkbox', { name: 'Staging' }));
        expect(onChange).toHaveBeenLastCalledWith(['prod', 'dev', 'staging']);
    });

    it('unchecking removes just that member, in place', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={environmentsField} value={['prod', 'dev', 'staging']} onChange={onChange} />);
        await user.click(screen.getByRole('checkbox', { name: 'Development' }));
        expect(onChange).toHaveBeenLastCalledWith(['prod', 'staging']);
    });
});
