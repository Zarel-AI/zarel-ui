// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';

const statusField: FieldToolDefinition = {
    name: 'status',
    type: 'enum',
    required: true,
    label: 'Status',
    options: ['open', 'closed'],
};

describe('FieldInput — enum (covers spec scenario 3)', () => {
    it('renders a combobox showing the current value', () => {
        render(<FieldInput field={statusField} value="open" onChange={() => {}} />);
        const trigger = screen.getByRole('combobox', { name: /Status/ });
        expect(trigger).toBeInTheDocument();
        expect(trigger.textContent).toContain('open');
    });

    it('emits the selected option string through onChange', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<FieldInput field={statusField} value="open" onChange={onChange} />);
        const trigger = screen.getByRole('combobox', { name: /Status/ });
        await user.click(trigger);
        const closedOption = await screen.findByRole('option', { name: 'closed' });
        await user.click(closedOption);
        expect(onChange).toHaveBeenLastCalledWith('closed');
    });
});
