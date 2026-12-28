// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Textarea } from '../../components/textarea.js';

describe('Textarea', () => {
    it('renders with provided value', () => {
        render(<Textarea aria-label="notes" value="hello" onChange={() => {}} />);
        expect(screen.getByRole('textbox', { name: 'notes' })).toHaveValue('hello');
    });

    it('fires onChange on user input', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<Textarea aria-label="notes" onChange={onChange} />);
        await user.type(screen.getByRole('textbox', { name: 'notes' }), 'a');
        expect(onChange).toHaveBeenCalled();
    });

    it('disabled blocks input', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<Textarea aria-label="notes" disabled onChange={onChange} />);
        await user.type(screen.getByRole('textbox', { name: 'notes' }), 'a');
        expect(onChange).not.toHaveBeenCalled();
    });

    it('forwards aria-invalid', () => {
        render(<Textarea aria-label="notes" aria-invalid />);
        expect(screen.getByRole('textbox', { name: 'notes' })).toHaveAttribute('aria-invalid', 'true');
    });
});
