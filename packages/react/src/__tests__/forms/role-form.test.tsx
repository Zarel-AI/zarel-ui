// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T039 / US1 — RoleForm vitest unit tests.
 *
 * Covers FR-001 (role authoring CRUD), FR-014 (unsaved-changes guard via
 * cancel), FR-027 (round-trip integrity via mocked submitFn). Edits a
 * pre-populated role, asserts the form's submitFn receives the modified
 * payload, asserts cancel resets to the initial values.
 *
 * The edit is `auto_assign`, the column the roles route writes. The labels are read-only since
 * a later change, and what that means is asserted in `role-round-trip.test.tsx`.
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RoleForm } from '../../forms/role-form.js';
import { setDefaultRolesFetcher } from '../../fetchers/roles-fetcher.js';
import type { RoleEdit, LocalizedContent } from '../../forms/types.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';

function buildI18nValue(): { locale: string; t: (k: string) => string } {
    return { locale: 'en', t: (k) => k };
}

function wrap(ui: React.ReactElement): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={buildI18nValue()}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

const SAMPLE_ROLE: RoleEdit = {
    name: 'customer_support',
    i18n: {
        en: { label: 'Customer Support' },
        es: { label: 'Atención al Cliente' },
    } as LocalizedContent,
};

describe('<RoleForm> (FR-001 / FR-014 / FR-027)', () => {
    beforeEach(() => setDefaultRolesFetcher(undefined));

    it('renders create mode when role prop is undefined', () => {
        render(wrap(<RoleForm onSuccess={() => {}} />));
        // Library falls back to its bundled EN catalog when the host t()
        // returns the key unchanged — so the submit button shows the
        // translated text.
        expect(screen.getByTestId('role-form-submit').textContent).toContain('Create role');
    });

    it('round-trip: load → edit → submit → submitFn receives modified payload (FR-027)', async () => {
        // Provide a fetcher that returns the sample role for the get path.
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn().mockResolvedValue({ ok: true, value: SAMPLE_ROLE } as never),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const submitFn = vi.fn(async (input: RoleEdit) => input);
        render(wrap(<RoleForm role="customer_support" submitFn={submitFn} />));

        // Wait for initial load
        await waitFor(() => expect((document.getElementById('role-form-en-label') as HTMLInputElement).value).toBe('Customer Support'));

        // Edit `auto_assign`
        fireEvent.click(document.getElementById('role-auto-assign') as HTMLInputElement);

        // Submit
        fireEvent.click(screen.getByTestId('role-form-submit'));

        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        const submittedPayload = submitFn.mock.calls[0]![0];
        expect(submittedPayload.name).toBe('customer_support');
        expect(submittedPayload.auto_assign).toBe(true);
    });

    it('cancel resets dirty edits to the initial server values (FR-014)', async () => {
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn().mockResolvedValue({ ok: true, value: SAMPLE_ROLE } as never),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const onCancel = vi.fn();
        render(wrap(<RoleForm role="customer_support" onCancel={onCancel} />));

        await waitFor(() => expect((document.getElementById('role-form-en-label') as HTMLInputElement).value).toBe('Customer Support'));

        const autoAssign = document.getElementById('role-auto-assign') as HTMLInputElement;
        fireEvent.click(autoAssign);
        expect(autoAssign.checked).toBe(true);

        fireEvent.click(screen.getByTestId('role-form-cancel'));
        expect(onCancel).toHaveBeenCalled();
        expect(autoAssign.checked).toBe(false);
    });

    it('surfaces auth-revoked draft recovery on 403 submit error (FR-020)', async () => {
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn().mockResolvedValue({ ok: true, value: SAMPLE_ROLE } as never),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const submitFn = vi.fn(async () => {
            throw Object.assign(new Error('forbidden'), { status: 403, code: 'forbidden' });
        });
        render(wrap(<RoleForm role="customer_support" submitFn={submitFn} />));

        await waitFor(() => expect((document.getElementById('role-form-en-label') as HTMLInputElement).value).toBe('Customer Support'));

        fireEvent.click(screen.getByTestId('role-form-submit'));
        await waitFor(() => expect(screen.queryByTestId('role-form-draft-recovery')).not.toBeNull());
        // The serialised draft is shown verbatim — verify it contains the
        // submitted role.
        expect(screen.getByTestId('role-form-draft-recovery-payload').textContent).toContain('customer_support');
    });

    it('a refused save shows the server\'s reason, and a cancel clears it', async () => {
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn().mockResolvedValue({ ok: true, value: SAMPLE_ROLE } as never),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const refusal = Object.assign(new Error('Role \'customer_support\' already exists'), { name: 'ZarelAPIError', code: 'CONFLICT' });
        render(wrap(<RoleForm role="customer_support" submitFn={vi.fn().mockRejectedValue(refusal)} />));
        await waitFor(() => expect((document.getElementById('role-form-en-label') as HTMLInputElement).value).toBe('Customer Support'));

        fireEvent.click(screen.getByTestId('role-form-submit'));
        expect((await screen.findByRole('alert')).textContent).toBe('Role \'customer_support\' already exists');

        fireEvent.click(screen.getByTestId('role-form-cancel'));
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    });
});
