// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A composite's `role="group"` is named by what the label SHOWS, override included.
 *
 * `FieldInput` rendered a `labelOverride` in its visible `<Label>` and passed nothing of it to the
 * renderer, while every composite named its group from `field.label ?? field.name` — so a caller
 * passing an override (`context-aware/entity-field.tsx` does) showed one name and had a screen
 * reader announce another, for every composite type at once.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const composites: ReadonlyArray<FieldToolDefinition> = [
    { name: 'billing_address', type: 'address', required: false, label: 'Billing address' },
    { name: 'site', type: 'geolocation', required: false, label: 'Site' },
    { name: 'notice', type: 'period', required: false, label: 'Notice span' },
    {
        name: 'allowed_environments',
        type: 'enum[]',
        required: false,
        label: 'Environments',
        options: ['dev', 'prod'],
    },
];

describe('FieldInput — a composite group is named by the label it shows', () => {
    it.each(composites)('$type: a labelOverride names the group, and the field label no longer does', (field) => {
        render(<FieldInput field={field} value={undefined} onChange={vi.fn()} labelOverride="Shown instead" />);
        expect(screen.getByText('Shown instead')).toBeInTheDocument();
        expect(screen.getByRole('group', { name: 'Shown instead' })).toBeInTheDocument();
        expect(screen.queryByRole('group', { name: field.label })).toBeNull();
    });

    it.each(composites)('$type: with no override and no field label, the group is named by the field name', (field) => {
        const unlabelled = { ...field, label: undefined };
        render(<FieldInput field={unlabelled} value={undefined} onChange={vi.fn()} />);
        expect(screen.getByRole('group', { name: field.name })).toBeInTheDocument();
    });

    it.each(composites)('$type: the group carries the id, the description and the invalid state FieldInput hands it', (field) => {
        render(<FieldInput field={field} value={undefined} onChange={vi.fn()} error="Required" />);
        const group = screen.getByRole('group', { name: field.label });
        const describedBy = group.getAttribute('aria-describedby');
        expect(describedBy).not.toBeNull();
        expect(document.getElementById(describedBy!.split(' ')[0]!)).toHaveTextContent('Required');
        expect(group).toHaveAttribute('aria-invalid', 'true');
        expect(document.querySelector(`label[for="${group.id}"]`)).toHaveTextContent(field.label!);
    });
});
