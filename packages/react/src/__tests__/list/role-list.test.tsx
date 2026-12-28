// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T040 / US1 — RoleList vitest unit tests.
 *
 * Covers FR-002 (list with locale-resolved labels) and FR-015 (empty state).
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RoleList } from '../../list/role-list.js';
import { setDefaultRolesFetcher, type RolesFetcher } from '../../fetchers/roles-fetcher.js';
import type { Role } from '../../fetchers/schemas/index.js';
import { ok } from '../../fetchers/schemas/parse-result.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';

function wrap(ui: React.ReactElement, locale: 'en' | 'es' = 'en'): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale, t: (k) => k }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

const ROLES: ReadonlyArray<Role> = [
    {
        name: 'admin',
        i18n: { en: { label: 'Administrator' }, es: { label: 'Administrador' } },
    },
    {
        name: 'customer_support',
        i18n: { en: { label: 'Customer Support' }, es: { label: 'Atención al Cliente' } },
    },
];

describe('<RoleList> (FR-002, FR-015)', () => {
    beforeEach(() => setDefaultRolesFetcher(undefined));

    it('shows fetcher-not-configured when no fetcher is set', async () => {
        render(wrap(<RoleList />));
        // The query is always enabled now (so changes to setDefaultRolesFetcher
        // after first render trigger a refetch). When the fetcher is absent the
        // queryFn throws — wait for that error to surface.
        await waitFor(() => expect(screen.queryByTestId('role-list-not-configured')).not.toBeNull(), { timeout: 5000 });
    });

    it('renders the empty state when the fetcher returns []', async () => {
        setDefaultRolesFetcher({
            list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok([])),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        render(wrap(<RoleList />));
        await waitFor(() => expect(screen.queryByTestId('role-list-empty')).not.toBeNull());
    });

    it('renders rows with EN labels in the en locale', async () => {
        setDefaultRolesFetcher({
            list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok(ROLES)),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        render(wrap(<RoleList />, 'en'));
        await waitFor(() => expect(screen.getByTestId('role-list-items')).toBeInTheDocument());
        expect(screen.getByTestId('role-list-item-admin').textContent).toContain('Administrator');
        expect(screen.getByTestId('role-list-item-customer_support').textContent).toContain('Customer Support');
    });

    it('renders rows with ES labels when locale=es (FR-013 locale flip)', async () => {
        setDefaultRolesFetcher({
            list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok(ROLES)),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        render(wrap(<RoleList />, 'es'));
        await waitFor(() => expect(screen.getByTestId('role-list-items')).toBeInTheDocument());
        expect(screen.getByTestId('role-list-item-admin').textContent).toContain('Administrador');
        expect(screen.getByTestId('role-list-item-customer_support').textContent).toContain('Atención al Cliente');
    });

    it('falls back to EN label when active locale has no label entry', async () => {
        const enOnly: ReadonlyArray<Role> = [
            { name: 'partial', i18n: { en: { label: 'Partial Role' } } },
        ];
        setDefaultRolesFetcher({
            list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok(enOnly)),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        render(wrap(<RoleList />, 'es'));
        await waitFor(() => expect(screen.getByTestId('role-list-items')).toBeInTheDocument());
        expect(screen.getByTestId('role-list-item-partial').textContent).toContain('Partial Role');
    });

    it('renders the name once (no duplicate <code>) when the role has no label', async () => {
        const noLabel: ReadonlyArray<Role> = [{ name: 'account_owner', i18n: {} }];
        setDefaultRolesFetcher({
            list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok(noLabel)),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        render(wrap(<RoleList />, 'en'));
        await waitFor(() => expect(screen.getByTestId('role-list-items')).toBeInTheDocument());
        const item = screen.getByTestId('role-list-item-account_owner');
        expect(item.textContent).toBe('account_owner');
        expect(item.querySelector('code')).toBeNull();
    });

    // FR-005 — host-injected error-message override (e.g. contract-plane-unavailable).
    it('renders the resolveErrorMessage override on a load error', async () => {
        const err = Object.assign(new Error('raw sdk message'), { code: 'contract_plane_credential_unavailable' });
        setDefaultRolesFetcher({
            list: vi.fn().mockRejectedValue(err),
            get: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const resolveErrorMessage = (e: unknown): string | undefined =>
            (e as { code?: string }).code === 'contract_plane_credential_unavailable'
                ? 'Contract plane unavailable' : undefined;
        render(wrap(<RoleList resolveErrorMessage={resolveErrorMessage} />));
        await waitFor(() => expect(screen.queryByTestId('role-list-not-configured')).not.toBeNull());
        expect(screen.getByTestId('role-list-not-configured').textContent).toBe('Contract plane unavailable');
    });

    it('falls back to the default error text when resolveErrorMessage returns undefined', async () => {
        setDefaultRolesFetcher({
            list: vi.fn().mockRejectedValue(new Error('some other error')),
            get: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        render(wrap(<RoleList resolveErrorMessage={() => undefined} />));
        await waitFor(() => expect(screen.queryByTestId('role-list-not-configured')).not.toBeNull());
        // The harness `t` is identity, so the raw message renders unchanged.
        expect(screen.getByTestId('role-list-not-configured').textContent).toBe('some other error');
    });

    it('clicking a row fires onSelect with the role name', async () => {
        setDefaultRolesFetcher({
            list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok(ROLES)),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const onSelect = vi.fn();
        render(wrap(<RoleList onSelect={onSelect} />));
        await waitFor(() => expect(screen.getByTestId('role-list-items')).toBeInTheDocument());
        fireEvent.click(screen.getByTestId('role-list-item-admin').querySelector('button')!);
        expect(onSelect).toHaveBeenCalledWith('admin');
    });

    it('clicking "+ New" fires onCreate', async () => {
        setDefaultRolesFetcher({
            list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok([])),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const onCreate = vi.fn();
        render(wrap(<RoleList onCreate={onCreate} />));
        await waitFor(() => expect(screen.getByTestId('role-list-empty')).not.toBeNull());
        fireEvent.click(screen.getByTestId('role-list-new'));
        expect(onCreate).toHaveBeenCalled();
    });
});
