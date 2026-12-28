// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `<TransitionConfirmDialog>` stays mounted between decisions, so what one left in it — its words, its refusal, a submit
// still waiting — must not reach the next.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransitionConfirmDialog, type TransitionConfirmDialogProps } from '../../transitions/transition-confirm-dialog.js';

const BASE: TransitionConfirmDialogProps = {
    open: true,
    onClose: () => undefined,
    preview: 'submitted → approved',
    requiresReason: false,
    mode: 'request',
    onConfirm: async () => undefined,
};

const textarea = (): HTMLTextAreaElement => screen.getByTestId<HTMLTextAreaElement>('transition-confirm-textarea');

describe('TransitionConfirmDialog', () => {
    it('keeps what the person wrote across a render that asks for the same decision', async () => {
        const { rerender } = render(<TransitionConfirmDialog {...BASE} />);
        await userEvent.type(textarea(), 'over the limit');
        rerender(<TransitionConfirmDialog {...BASE} onClose={() => undefined} />);
        expect(textarea().value).toBe('over the limit');
    });

    it.each([
        ['another transition', { preview: 'submitted → rejected' }],
        ['another mode', { mode: 'resolve-reject' as const }],
    ])('starts clean when it turns to %s while open', async (_name, change) => {
        const { rerender } = render(<TransitionConfirmDialog {...BASE} />);
        await userEvent.type(textarea(), 'over the limit');
        rerender(<TransitionConfirmDialog {...BASE} {...change} />);
        expect(textarea().value).toBe('');
    });

    it('starts clean when it opens again after a confirm nobody settled', async () => {
        const props = { ...BASE, onConfirm: (): Promise<void> => new Promise(() => undefined) };
        const { rerender } = render(<TransitionConfirmDialog {...props} />);
        await userEvent.type(textarea(), 'over the limit');
        await userEvent.click(screen.getByTestId('transition-confirm-submit'));
        expect(textarea().disabled).toBe(true);
        rerender(<TransitionConfirmDialog {...props} open={false} />);
        rerender(<TransitionConfirmDialog {...props} />);
        expect(textarea().value).toBe('');
        expect(textarea().disabled).toBe(false);
    });
});
