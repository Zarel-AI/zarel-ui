// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../primitives/field-input.js';

describe('FieldInput a11y (FR-H06, SC-013)', () => {
    it('string input is labelled by its <Label> (htmlFor association)', () => {
        const field: FieldToolDefinition = {
            name: 'title', type: 'string', required: false, label: 'Title',
        };
        render(<FieldInput field={field} value="" onChange={() => {}} />);
        // getByLabelText proves htmlFor binding works.
        expect(screen.getByLabelText('Title')).toBeInTheDocument();
    });

    it('renders aria-describedby pointing to the helper paragraph', () => {
        const field: FieldToolDefinition = {
            name: 'title', type: 'string', required: false, label: 'Title',
            description: 'A helpful note',
        };
        render(<FieldInput field={field} value="" onChange={() => {}} />);
        const input = screen.getByLabelText('Title') as HTMLInputElement;
        const describedBy = input.getAttribute('aria-describedby');
        expect(describedBy).toBeTruthy();
        const helper = document.getElementById(describedBy!);
        expect(helper).not.toBeNull();
        expect(helper!.textContent).toBe('A helpful note');
    });

    it('sets aria-invalid="true" when error is non-empty', () => {
        const field: FieldToolDefinition = {
            name: 'title', type: 'string', required: false, label: 'Title',
        };
        render(<FieldInput field={field} value="" onChange={() => {}} error="Bad" />);
        const input = screen.getByLabelText('Title') as HTMLInputElement;
        expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('does not set aria-invalid when error is empty', () => {
        const field: FieldToolDefinition = {
            name: 'title', type: 'string', required: false, label: 'Title',
        };
        render(<FieldInput field={field} value="" onChange={() => {}} />);
        const input = screen.getByLabelText('Title') as HTMLInputElement;
        // Either absent or "false"
        const v = input.getAttribute('aria-invalid');
        expect(v === null || v === 'false').toBe(true);
    });

    it('boolean input is reachable via its label', () => {
        const field: FieldToolDefinition = {
            name: 'active', type: 'boolean', required: false, label: 'Active',
        };
        render(<FieldInput field={field} value={false} onChange={() => {}} />);
        // Radix Checkbox + Label — label clicking should target the checkbox.
        expect(screen.getByLabelText('Active')).toBeInTheDocument();
    });

    it('enum trigger has role=combobox and is labelled', () => {
        const field: FieldToolDefinition = {
            name: 'status', type: 'enum', required: false, label: 'Status',
            options: ['a', 'b'],
        };
        render(<FieldInput field={field} value="" onChange={() => {}} />);
        expect(screen.getByRole('combobox', { name: /Status/ })).toBeInTheDocument();
    });

    it('date input is reachable via its label', () => {
        const field: FieldToolDefinition = {
            name: 'due', type: 'date', required: false, label: 'Due',
        };
        render(<FieldInput field={field} value={undefined} onChange={() => {}} />);
        expect(screen.getByLabelText('Due')).toBeInTheDocument();
    });
});
