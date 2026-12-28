// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '../../components/select.js';

function Harness({ value, onValueChange, disabled }: {
    value?: string;
    onValueChange?: (v: string) => void;
    disabled?: boolean;
}): React.JSX.Element {
    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled}>
            <SelectTrigger aria-label="status">
                <SelectValue placeholder="Pick one" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
        </Select>
    );
}

describe('Select', () => {
    it('renders trigger with combobox role and accessible name', () => {
        render(<Harness />);
        const trigger = screen.getByRole('combobox', { name: 'status' });
        expect(trigger).toBeInTheDocument();
    });

    it('opens with Enter and selects with Enter via keyboard', async () => {
        const user = userEvent.setup();
        const onValueChange = vi.fn();
        render(<Harness onValueChange={onValueChange} />);
        const trigger = screen.getByRole('combobox', { name: 'status' });
        trigger.focus();
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await user.keyboard('{Enter}');
        const closed = await screen.findByRole('option', { name: 'Closed' });
        expect(closed).toBeInTheDocument();
        await user.keyboard('{ArrowDown}{Enter}');
        expect(onValueChange).toHaveBeenCalled();
    });

    it('opens with click', async () => {
        const user = userEvent.setup();
        render(<Harness />);
        const trigger = screen.getByRole('combobox', { name: 'status' });
        await user.click(trigger);
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('disabled prevents interaction', async () => {
        const user = userEvent.setup();
        const onValueChange = vi.fn();
        render(<Harness disabled onValueChange={onValueChange} />);
        const trigger = screen.getByRole('combobox', { name: 'status' });
        expect(trigger).toBeDisabled();
        await user.click(trigger);
        expect(onValueChange).not.toHaveBeenCalled();
    });
});
