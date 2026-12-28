// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const titleField: FieldToolDefinition = {
    name: 'title',
    type: 'string',
    required: true,
    label: 'Title',
    description: 'A short title for this task.',
    constraints: { min_length: 3 },
};

const multilineField: FieldToolDefinition = {
    name: 'notes',
    type: 'string',
    required: false,
    label: 'Notes',
    config: { multiline: true },
};

describe('FieldInput — string', () => {
    it('renders an input labelled by field.label with required indicator (FR-A05, FR-B01)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={titleField} value="" onChange={onChange} />);
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
        // Asterisk should be in the rendered DOM
        expect(screen.getByText('*')).toBeInTheDocument();
    });

    it('renders the description as helper text (FR-B04)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={titleField} value="" onChange={onChange} />);
        expect(screen.getByText('A short title for this task.')).toBeInTheDocument();
    });

    it('replaces description with error text when error is set (FR-B04)', () => {
        const onChange = vi.fn();
        const { rerender } = render(
            <FieldInput field={titleField} value="" onChange={onChange} error="Too short" />,
        );
        expect(screen.queryByText('A short title for this task.')).not.toBeInTheDocument();
        expect(screen.getByText('Too short')).toBeInTheDocument();
        // aria-invalid set on the input itself
        const input = screen.getByLabelText(/Title/) as HTMLInputElement;
        expect(input).toHaveAttribute('aria-invalid', 'true');
        // Clearing error restores description
        rerender(<FieldInput field={titleField} value="" onChange={onChange} />);
        expect(screen.getByText('A short title for this task.')).toBeInTheDocument();
    });

    it('forwards typed text through onChange as a string (FR-A09)', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={titleField} value="" onChange={onChange} />);
        const input = screen.getByLabelText(/Title/) as HTMLInputElement;
        await user.type(input, 'H');
        expect(onChange).toHaveBeenLastCalledWith('H');
    });

    it('disabled blocks user input (FR-A02 / FR-A05)', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={titleField} value="" onChange={onChange} disabled />);
        const input = screen.getByLabelText(/Title/) as HTMLInputElement;
        await user.type(input, 'X');
        expect(onChange).not.toHaveBeenCalled();
        expect(input).toBeDisabled();
    });

    it('renders a textarea when field.config.multiline is true', () => {
        const onChange = vi.fn();
        render(<FieldInput field={multilineField} value="" onChange={onChange} />);
        const textarea = screen.getByLabelText(/Notes/);
        expect(textarea.tagName.toLowerCase()).toBe('textarea');
    });
});
