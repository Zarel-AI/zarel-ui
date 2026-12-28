// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Checkbox } from '../../components/checkbox.js';

describe('Checkbox', () => {
    it('renders with role=checkbox', () => {
        render(<Checkbox aria-label="accept" />);
        expect(screen.getByRole('checkbox', { name: 'accept' })).toBeInTheDocument();
    });

    it('Space toggles state', async () => {
        const user = userEvent.setup();
        const onCheckedChange = vi.fn();
        render(<Checkbox aria-label="accept" onCheckedChange={onCheckedChange} />);
        const cb = screen.getByRole('checkbox', { name: 'accept' });
        cb.focus();
        await user.keyboard(' ');
        expect(onCheckedChange).toHaveBeenCalledWith(true);
    });

    it('reflects aria-checked', () => {
        render(<Checkbox aria-label="accept" checked />);
        const cb = screen.getByRole('checkbox', { name: 'accept' });
        expect(cb).toHaveAttribute('aria-checked', 'true');
    });

    it('disabled blocks interaction', async () => {
        const user = userEvent.setup();
        const onCheckedChange = vi.fn();
        render(<Checkbox aria-label="accept" disabled onCheckedChange={onCheckedChange} />);
        const cb = screen.getByRole('checkbox', { name: 'accept' });
        await user.click(cb);
        expect(onCheckedChange).not.toHaveBeenCalled();
    });
});
