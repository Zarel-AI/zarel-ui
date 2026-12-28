// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec 016 / M5 — internal `<ActionConfirmDialog>` tests.
 *
 * Imports from the internal path because the dialog is NOT part of the public
 * surface (FR-C04). This is the only test file that imports `actions/action-confirm-dialog`.
 */
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZarelAPIError } from '@zarel-ai/sdk';
import { ActionConfirmDialog } from '../../actions/action-confirm-dialog.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { PrimitivesProvider } from '../../provider/index.js';
import { testPrimitives } from '../test-primitives.js';
import { makeAction } from './test-helpers.js';

describe('<ActionConfirmDialog> (internal)', () => {
    it('renders title with action label', () => {
        const action = makeAction({ name: 'cancel_booking', entity: 'orders', verb: 'update', description: 'Cancel a booking' });
        render(
            <ActionConfirmDialog open action={action} onOpenChange={() => {}} onConfirm={async () => {}} />,
        );
        expect(screen.getByText(/Confirm action.*Cancel a booking/)).toBeInTheDocument();
    });

    it('renders description when present in DialogDescription', () => {
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update', description: 'a-desc' });
        render(<ActionConfirmDialog open action={action} onOpenChange={() => {}} onConfirm={async () => {}} />);
        // Description is in the dialog body (not the button).
        const descs = screen.getAllByText('a-desc');
        expect(descs.length).toBeGreaterThanOrEqual(1);
    });

    it('falls back to entity.verb when description is absent (a11y: Radix Dialog requires a description)', () => {
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update' });
        render(<ActionConfirmDialog open action={action} onOpenChange={() => {}} onConfirm={async () => {}} />);
        // Fallback shows "orders.update" so Radix has an aria-describedby target.
        expect(screen.getByText('orders.update')).toBeInTheDocument();
    });

    it('Cancel calls onOpenChange(false)', async () => {
        const onOpenChange = vi.fn();
        const user = userEvent.setup();
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update' });
        render(<ActionConfirmDialog open action={action} onOpenChange={onOpenChange} onConfirm={async () => {}} />);
        await user.click(screen.getByTestId('action-confirm-cancel'));
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('Confirm calls onConfirm, and collects nothing: `notes` is retired', async () => {
        const onConfirm = vi.fn(async () => {});
        const user = userEvent.setup();
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update' });
        render(<ActionConfirmDialog open action={action} onOpenChange={() => {}} onConfirm={onConfirm} />);
        expect(screen.queryByRole('textbox')).toBeNull();
        await user.click(screen.getByTestId('action-confirm-submit'));
        expect(onConfirm).toHaveBeenCalledWith();
    });

    it('Confirm button is disabled while submitting=true', () => {
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update' });
        render(<ActionConfirmDialog open action={action} onOpenChange={() => {}} onConfirm={async () => {}} submitting />);
        const submit = screen.getByTestId('action-confirm-submit');
        expect(submit).toBeDisabled();
        expect(submit.textContent).toMatch(/Processing/);
    });

    it('serverError prop renders inline alert', () => {
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update' });
        const err = new ZarelAPIError(500, 'internal_error', 'oops', 'something broke', 'r-1');
        render(<ActionConfirmDialog open action={action} onOpenChange={() => {}} onConfirm={async () => {}} serverError={err} />);
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/something broke/);
    });

    it('messages override flows through via host-supplied t()', () => {
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update', description: 'desc' });
        const overrides: Record<string, string> = {
            'actions.confirmTitle': 'Approve',
            'actions.confirmButton': 'OK',
            'actions.cancelButton': 'NO',
        };
        const t = (key: string): string => overrides[key] ?? key;
        // Explicit wrapper bypasses setup.ts auto-wrap; we mount both
        // PrimitivesProvider (required by the dialog) and the I18nProvider
        // that injects our overrides.
        const Wrapper = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
            <PrimitivesProvider value={testPrimitives}>
                <I18nProvider value={{ locale: 'en', t }}>{children}</I18nProvider>
            </PrimitivesProvider>
        );
        render(
            <ActionConfirmDialog
                open
                action={action}
                onOpenChange={() => {}}
                onConfirm={async () => {}}
            />,
            { wrapper: Wrapper },
        );
        expect(screen.getByText(/Approve.*desc/)).toBeInTheDocument();
        expect(screen.getByTestId('action-confirm-submit').textContent).toBe('OK');
        expect(screen.getByTestId('action-confirm-cancel').textContent).toBe('NO');
    });

    it('does not call onOpenChange while submitting (prevents accidental close)', async () => {
        const onOpenChange = vi.fn();
        const user = userEvent.setup();
        const action = makeAction({ name: 'a', entity: 'orders', verb: 'update' });
        render(
            <ActionConfirmDialog
                open
                action={action}
                onOpenChange={onOpenChange}
                onConfirm={async () => await new Promise(() => {})}
                submitting
            />,
        );
        // Trying to ESC-close (Radix dispatches onOpenChange(false))
        // The dialog's onOpenChange handler ignores it when submitting.
        await user.keyboard('{Escape}');
        await waitFor(() => expect(onOpenChange).not.toHaveBeenCalled());
    });
});
