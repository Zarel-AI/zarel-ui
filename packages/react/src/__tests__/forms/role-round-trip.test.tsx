// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T042 / US1 — RoleForm round-trip integration test, restated later.
 *
 * This file asserted that a label typed into <RoleForm> survived save → reload. Against the real
 * route that stopped being true at spec-047: `contract.roles` stores no label, a contract publish
 * writes `contract."semantics/labels"`, and the claim held here only because the mocked `submitFn`
 * stored whatever it was handed, so the reload read back the test's own input. The form now shows
 * the published labels read-only. What this file asserts is that read-only is real (every control
 * is `readOnly`, and a value typed at one never reaches the submitted payload), that nothing offers
 * a locale no save could create, and that the form says where a label is changed.
 *
 * "Integration" here means the full Provider + Form composition runs
 * against a mocked fetcher; the real network/SDK layer is irrelevant
 * to the round-trip integrity guarantee.
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RoleForm } from '../../forms/role-form.js';
import { setDefaultRolesFetcher, type RolesFetcher } from '../../fetchers/roles-fetcher.js';
import type { RoleEdit } from '../../forms/types.js';
import type { Role } from '../../fetchers/schemas/index.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import { err, ok } from '../../fetchers/schemas/parse-result.js';

/**
 * The rendered label text for a library key.
 *
 * NOT the key itself, which is what this test asserted for as long as it sat outside
 * `vitest.config.ts`'s `include` and never ran. `useI18n` treats a host `t` that returns its
 * argument as "the host has no translation for this" and falls through to the library's own
 * catalog (FR-013a, host wins on collision) — so `t: (k) => k` renders `Label`, not
 * `roles.field.label`. That was already true of `common.*` when this was written; `roles.*`
 * entered the catalog later with spec-047, and nothing reported the test going stale because
 * nothing ran it.
 *
 * Read from the catalog rather than hardcoded, so this keeps asserting the label-to-input
 * ASSOCIATION — the part with accessibility value — without pinning the copy.
 */
const label = (key: string): string => {
    const text = defaultMessages.en[key];
    if (text === undefined) throw new Error(`no bundled EN message for \`${key}\``);
    return text;
};

function wrap(ui: React.ReactElement): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale: 'en', t: (k) => k }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

const PUBLISHED: Role = {
    name: 'customer_support',
    i18n: {
        en: { label: 'Customer Support', description: 'First-line responders' },
        es: { label: 'Atención al Cliente', description: 'Atención de primera línea' },
    },
};

/** Every label control the loaded role renders, found by its visible label and its id. */
const CONTROLS = [
    ['#role-form-en-label', 'roles.field.label'],
    ['#role-form-en-description', 'roles.field.description'],
    ['#role-form-es-label', 'roles.field.label'],
    ['#role-form-es-description', 'roles.field.description'],
] as const;

const control = (selector: string, key: string): HTMLInputElement | HTMLTextAreaElement =>
    screen.getByLabelText(label(key), { selector }) as HTMLInputElement | HTMLTextAreaElement;

function serveRole(): void {
    setDefaultRolesFetcher({
        list: vi.fn(),
        get: vi.fn(async () => ok(PUBLISHED)),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
    });
}

describe('RoleForm labels are what the publish resolved', () => {
    beforeEach(() => setDefaultRolesFetcher(undefined));

    it('load → type into every label → save: every control is read-only and no typed value is submitted', async () => {
        serveRole();
        const submitFn = vi.fn(async (input: RoleEdit) => input);

        render(wrap(<RoleForm role="customer_support" submitFn={submitFn} />));
        await waitFor(() => expect(control(...CONTROLS[0]).value).toBe('Customer Support'));

        for (const [selector, key] of CONTROLS) {
            const element = control(selector, key);
            expect(element.readOnly).toBe(true);
            expect(document.getElementById(element.getAttribute('aria-describedby') ?? '')?.textContent).toBe(label('common.labelsSetByPublish'));
            fireEvent.change(element, { target: { value: 'typed over' } });
        }

        fireEvent.click(screen.getByTestId('role-form-submit'));
        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        expect(JSON.stringify(submitFn.mock.calls[0]![0])).not.toContain('typed over');
    });

    it('offers no locale to add, and says where a label is changed', async () => {
        serveRole();
        render(wrap(<RoleForm role="customer_support" />));
        await waitFor(() => expect(control(...CONTROLS[0]).value).toBe('Customer Support'));

        expect(screen.queryByTestId('role-form-add-locale')).toBeNull();
        expect(screen.getByTestId('role-form-labels-note').textContent).toBe(label('common.labelsSetByPublish'));
    });

    it('update mode whose row did not load shows the note and no fieldset: the placeholder is not a published label', async () => {
        const get = vi.fn<RolesFetcher['get']>(async () => err({ kind: 'parse-error', resourceFamily: 'roles', responseKind: 'detail', issues: [] }));
        setDefaultRolesFetcher({ list: vi.fn(), get, create: vi.fn(), update: vi.fn(), delete: vi.fn(), holders: vi.fn(), grants: vi.fn() });

        render(wrap(<RoleForm role="customer_support" />));
        await waitFor(() => expect(screen.queryByTestId('role-form-labels-note')).not.toBeNull());

        expect(get).toHaveBeenCalled();
        expect(document.querySelectorAll('[data-testid^="role-form-locale-"]')).toHaveLength(0);
    });

    it('a role read without i18n still saves: the form cannot write i18n, so it does not require it', async () => {
        setDefaultRolesFetcher({
            list: vi.fn(),
            get: vi.fn(async () => ok<Role>({ name: 'unlabelled', i18n: {} })),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(), holders: vi.fn(), grants: vi.fn(),
        });
        const submitFn = vi.fn(async (input: RoleEdit) => input);

        render(wrap(<RoleForm role="unlabelled" submitFn={submitFn} />));
        await waitFor(() => expect((document.getElementById('role-name') as HTMLInputElement).value).toBe('unlabelled'));
        fireEvent.click(document.getElementById('role-auto-assign') as HTMLInputElement);
        fireEvent.click(screen.getByTestId('role-form-submit'));

        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        expect(submitFn.mock.calls[0]![0].auto_assign).toBe(true);
    });

    it('create mode shows the note and no locale fieldset: a role being created has no published label', () => {
        render(wrap(<RoleForm />));

        expect(screen.getByTestId('role-form-labels-note').textContent).toBe(label('common.labelsSetByPublish'));
        expect(document.querySelectorAll('[data-testid^="role-form-locale-"]')).toHaveLength(0);
    });
});
