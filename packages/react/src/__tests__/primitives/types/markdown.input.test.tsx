// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const bodyField: FieldToolDefinition = {
    name: 'body',
    type: 'markdown',
    required: true,
    label: 'Body',
    description: 'Article body in Markdown.',
};

describe('FieldInput — markdown', () => {
    it('renders a textarea (not the degraded single-line fallback) (FR-001)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={bodyField} value="" onChange={onChange} />);
        const editor = screen.getByLabelText(/Body/);
        expect(editor.tagName.toLowerCase()).toBe('textarea');
    });

    it('does not show the "Shown as text" badge (markdown is not degraded) (FR-001)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={bodyField} value="" onChange={onChange} />);
        expect(screen.queryByText('Shown as text')).not.toBeInTheDocument();
    });

    it('coerces a non-string value to text for display (FR-002)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={bodyField} value={42} onChange={onChange} />);
        const editor = screen.getByLabelText(/Body/) as HTMLTextAreaElement;
        expect(editor.value).toBe('42');
    });

    it('emits the raw edited string through onChange unchanged (FR-002)', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={bodyField} value="" onChange={onChange} />);
        const editor = screen.getByLabelText(/Body/) as HTMLTextAreaElement;
        await user.type(editor, '#');
        expect(onChange).toHaveBeenLastCalledWith('#');
    });

    it('wires accessibility attributes on the textarea (FR-003)', () => {
        const onChange = vi.fn();
        render(<FieldInput field={bodyField} value="" onChange={onChange} error="Required" />);
        const editor = screen.getByLabelText(/Body/) as HTMLTextAreaElement;
        expect(editor).toHaveAttribute('aria-invalid', 'true');
        expect(editor).toHaveAttribute('aria-describedby');
    });

    it('disabled blocks user input (FR-003)', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={bodyField} value="" onChange={onChange} disabled />);
        const editor = screen.getByLabelText(/Body/) as HTMLTextAreaElement;
        await user.type(editor, 'X');
        expect(onChange).not.toHaveBeenCalled();
        expect(editor).toBeDisabled();
    });
});
