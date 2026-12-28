// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A role shows, beside its label and its internal name, how many people hold it and what it may do.
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { RoleList } from '../../list/role-list.js';
import { summarizeGrants } from '../../list/role-access.js';
import { setDefaultRolesFetcher, type RolesFetcher } from '../../fetchers/roles-fetcher.js';
import { ok } from '../../fetchers/schemas/parse-result.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import { setDefaultEntityCatalogFetcher } from '../../context/use-entity-catalog.js';

function wrap(ui: React.ReactElement, locale: 'en' | 'es' = 'en'): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const t = (key: string, vars?: Record<string, string | number>): string =>
        ((defaultMessages[locale] as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_m, n: string) => String(vars?.[n] ?? ''));
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale, t }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

function fetcher(over: Partial<RolesFetcher>): RolesFetcher {
    return {
        list: vi.fn<RolesFetcher['list']>().mockResolvedValue(ok([
            { name: 'approver', i18n: { en: { label: 'Approver' } } },
            { name: 'viewer', i18n: { en: { label: 'Viewer' } } },
        ])),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        holders: vi.fn<RolesFetcher['holders']>().mockResolvedValue({ approver: 1 }),
        grants: vi.fn<RolesFetcher['grants']>().mockResolvedValue([
            { role: 'approver', grants: [{ on: 'records/orders', actions: ['read', { update: { fields: ['status'] } }, 'read'] }] },
        ]),
        ...over,
    };
}

describe('role access in <RoleList>', () => {
    beforeEach(() => setDefaultRolesFetcher(undefined));

    it('shows the label with the internal name, the holders and the summary', async () => {
        setDefaultRolesFetcher(fetcher({}));
        render(wrap(<RoleList />));
        const item = await screen.findByTestId('role-list-item-approver');
        expect(item.textContent).toContain('Approver');
        expect(item.querySelector('code')?.textContent).toBe('approver');
        await waitFor(() => expect(screen.getByTestId('role-holders-approver').textContent).toBe('1 person holds this role'));
        expect(screen.getByTestId('role-summary-approver').textContent).toContain('orders: view, edit');
    });

    it('says zero people and an empty summary for a role nobody holds and no grant names', async () => {
        setDefaultRolesFetcher(fetcher({}));
        render(wrap(<RoleList />));
        await waitFor(() => expect(screen.getByTestId('role-holders-viewer').textContent).toBe('0 people hold this role'));
        expect(screen.getByTestId('role-summary-viewer').textContent).toContain('It may not do anything yet.');
    });

    it('still lists the roles when the two reads fail, showing neither', async () => {
        setDefaultRolesFetcher(fetcher({
            holders: vi.fn<RolesFetcher['holders']>().mockRejectedValue(new Error('x')),
            grants: vi.fn<RolesFetcher['grants']>().mockRejectedValue(new Error('x')),
        }));
        render(wrap(<RoleList />));
        await screen.findByTestId('role-list-item-approver');
        await waitFor(() => expect(screen.queryByTestId('role-holders-approver')).toBeNull());
        expect(screen.queryByTestId('role-summary-approver')).toBeNull();
    });
});

describe('what a role may do, in the contract\'s words and the reader\'s language', () => {
    beforeEach(() => setDefaultRolesFetcher(undefined));
    afterEach(() => setDefaultEntityCatalogFetcher(undefined));

    it('names the entity by its label and each action as a verb: "Activos: crear, ver, modificar"', async () => {
        setDefaultEntityCatalogFetcher(async () => ({
            entities: [{ entity_name: 'assets', entity_label: 'Activos', fields: [], actions: [], tool_names: [] }],
            roles: [], flows: [], transitions: [],
        }) as unknown as UserToolCatalog);
        setDefaultRolesFetcher(fetcher({
            grants: vi.fn<RolesFetcher['grants']>().mockResolvedValue([{ role: 'approver', grants: [
                { on: 'records/assets', actions: ['create', 'read', { update: {} }] },
                { on: 'entities', actions: ['read'] },
                { on: 'flows/instances/onboarding', actions: ['trigger'] },
                // A runtime grant is a verb on a resource path; `system` is the resource of what has none narrower.
                { on: 'audit/traces', actions: [{ read: {} }] },
                { on: 'system', actions: [{ import_tenant_data: {} }, 'a_future_action'] },
            ] }]),
        }));
        render(wrap(<RoleList />, 'es'));
        await waitFor(() => expect(screen.getByTestId('role-summary-approver').textContent).toContain('Activos: crear, ver, modificar'));
        const text = screen.getByTestId('role-summary-approver').textContent ?? '';
        expect(text).toContain('Entidades: ver');
        expect(text).toContain('Flujo onboarding: iniciar');
        expect(text).toContain('Trazas: ver');
        expect(text).toContain('La organización en su conjunto: importar datos, a future action');
        expect(text).not.toContain('records/');
    });

    it('sets the internal name apart from the label rather than gluing it to it', async () => {
        setDefaultRolesFetcher(fetcher({}));
        render(wrap(<RoleList />));
        const item = await screen.findByTestId('role-list-item-approver');
        const label = item.querySelector('strong');
        const name = item.querySelector('code');
        expect(label?.parentElement).toBe(name?.parentElement);
        expect(label?.parentElement?.className).toContain('gap-x-2');
    });
});

describe('summarizeGrants', () => {
    it('reads an action from a bare name or from the key of its narrowed object, once each', () => {
        expect(summarizeGrants({ role: 'r', grants: [{ on: 'entities', actions: ['read', { create: {} }, 'read'] }] }))
            .toEqual([{ on: 'entities', actions: ['read', 'create'] }]);
    });
});
