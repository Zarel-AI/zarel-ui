// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T041 / US1 — RoleDetail vitest unit tests.
 *
 * Covers FR-003 (detail panel with referenced-by) and FR-024 (delete
 * refused when references exist).
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RoleDetail } from '../../list/role-detail.js';
import { setDefaultRolesFetcher } from '../../fetchers/roles-fetcher.js';
import type { RoleEdit, LocalizedContent } from '../../forms/types.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';

function wrap(ui: React.ReactElement): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale: 'en', t: (k) => k }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

const BASE_ROLE: RoleEdit = {
    name: 'admin',
    i18n: { en: { label: 'Administrator' } } as LocalizedContent,
};

describe('<RoleDetail> (FR-003, FR-024)', () => {
    beforeEach(() => setDefaultRolesFetcher(undefined));

    it('renders the no-references panel when referencedBy is empty', async () => {
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn().mockResolvedValue({ ok: true, value: BASE_ROLE } as never),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        render(wrap(<RoleDetail role="admin" />));
        await waitFor(() => expect(screen.getByTestId('role-detail-no-references')).toBeInTheDocument());
    });

    it('lists references and refuses delete when references exist (FR-024)', async () => {
        const role: RoleEdit = {
            ...BASE_ROLE,
            referencedBy: [
                { kind: 'policy', identifier: 'order:approve', path: '/admin/policies?role=admin' },
                { kind: 'transition', identifier: 'orders.status:draft__approved', path: '/admin/state-machines' },
            ],
        };
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn().mockResolvedValue({ ok: true, value: role } as never),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const onDelete = vi.fn();
        render(wrap(<RoleDetail role="admin" onDelete={onDelete} />));
        await waitFor(() => expect(screen.getByTestId('role-detail-reference-list')).toBeInTheDocument());

        const deleteBtn = screen.getByTestId('role-detail-delete') as HTMLButtonElement;
        expect(deleteBtn.disabled).toBe(true);
        // Should ALSO surface the explanatory message
        expect(screen.getByTestId('role-detail-delete-refused')).toBeInTheDocument();
        fireEvent.click(deleteBtn);
        expect(onDelete).not.toHaveBeenCalled();
    });

    it('delete is enabled when referencedBy is empty (FR-024 happy path)', async () => {
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn().mockResolvedValue({ ok: true, value: BASE_ROLE } as never),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const onDelete = vi.fn();
        render(wrap(<RoleDetail role="admin" onDelete={onDelete} />));
        await waitFor(() => expect(screen.getByTestId('role-detail-no-references')).toBeInTheDocument());

        const deleteBtn = screen.getByTestId('role-detail-delete') as HTMLButtonElement;
        expect(deleteBtn.disabled).toBe(false);
        fireEvent.click(deleteBtn);
        expect(onDelete).toHaveBeenCalledWith('admin');
    });
});
