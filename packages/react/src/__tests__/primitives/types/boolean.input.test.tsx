// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const activeField: FieldToolDefinition = {
    name: 'active',
    type: 'boolean',
    required: false,
    label: 'Active',
};

describe('FieldInput — boolean', () => {
    it('renders a checkbox', () => {
        render(<FieldInput field={activeField} value={false} onChange={() => {}} />);
        expect(screen.getByRole('checkbox', { name: /Active/ })).toBeInTheDocument();
    });

    it('reflects boolean state via aria-checked', () => {
        const { rerender } = render(
            <FieldInput field={activeField} value={true} onChange={() => {}} />,
        );
        const checked = screen.getByRole('checkbox', { name: /Active/ });
        expect(checked).toHaveAttribute('aria-checked', 'true');
        rerender(<FieldInput field={activeField} value={false} onChange={() => {}} />);
        expect(screen.getByRole('checkbox', { name: /Active/ })).toHaveAttribute('aria-checked', 'false');
    });

    it('emits a boolean through onChange (FR-A09)', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={activeField} value={false} onChange={onChange} />);
        const checkbox = screen.getByRole('checkbox', { name: /Active/ });
        await user.click(checkbox);
        expect(onChange).toHaveBeenLastCalledWith(true);
    });
});
