// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T049 — pt-only locale round-trip through FlowForm, restated later.
 *
 * Verifies SC-005's rendering half: a tenant whose labels exist only in `pt` sees the `pt` block
 * and nothing smuggled in beside it. Its editing half ("edit, save, and reload without losing the
 * `pt` block") described a write no route performs since spec-047: the flow route refuses `i18n`,
 * and labels are written by a contract publish. So the section is read-only, it renders only the
 * locales the publish carries, and the second clause asserts that a value typed there is never
 * submitted.
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowForm } from '../../forms/flow-form.js';
import { setDefaultFlowsFetcher } from '../../fetchers/flows-fetcher.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import type { Flow } from '../../fetchers/schemas/index.js';

function wrap(ui: React.ReactElement, locale = 'en'): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale, t: (k) => k }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

const PT_ONLY_FLOW: Flow = {
    name: 'comprar_flow',
    i18n: { pt: { label: 'Comprar', description: 'Comprar producto' } },
    trigger: { type: 'conversational', intent: 'El usuario quiere comprar' },
    steps: [{ name: 'pick', capability: 'pick_item', input: {} }],
};

function serveFlow(): void {
    setDefaultFlowsFetcher({
        list: vi.fn(),
        get: vi.fn().mockResolvedValue({ ok: true, value: PT_ONLY_FLOW }),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        listRuns: vi.fn(),
    } as never);
}

describe('<FlowForm> pt-only locale round-trip (SC-005)', () => {
    beforeEach(() => setDefaultFlowsFetcher(undefined));

    it('renders only the published Portuguese fieldset: the active locale gets no empty box', async () => {
        serveFlow();

        render(wrap(<FlowForm flow="comprar_flow" />, 'en'));
        // Wait for the form to mount the loaded value.
        await waitFor(() => expect(screen.queryByTestId('flow-form')).not.toBeNull());

        // Portuguese fieldset is rendered (row had pt key).
        await waitFor(() => expect(screen.queryByTestId('flow-form-locale-pt')).not.toBeNull());
        // English is the active UI locale and has nothing published, so it gets no fieldset: an
        // empty read-only box would claim the published label is blank.
        expect(screen.queryByTestId('flow-form-locale-en')).toBeNull();
        // Spanish must NOT be rendered as a fieldset (not on row, not active).
        expect(screen.queryByTestId('flow-form-locale-es')).toBeNull();
    });

    it('the pt block is read-only: a typed value is never submitted', async () => {
        const submitFn = vi.fn().mockResolvedValue(PT_ONLY_FLOW);
        serveFlow();

        render(wrap(<FlowForm flow="comprar_flow" submitFn={submitFn} />, 'pt'));

        await waitFor(() => expect(screen.queryByTestId('flow-form-locale-pt')).not.toBeNull());

        for (const id of ['flow-form-pt-label', 'flow-form-pt-description']) {
            const element = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement;
            expect(element.readOnly).toBe(true);
            expect(document.getElementById(element.getAttribute('aria-describedby') ?? '')?.textContent).toBe(defaultMessages.en['common.labelsSetByPublish']);
            fireEvent.change(element, { target: { value: 'Comprar producto digital' } });
        }
        expect(screen.queryByTestId('flow-form-add-locale')).toBeNull();
        expect(screen.getByTestId('flow-form-labels-note').textContent).toBe(defaultMessages.en['common.labelsSetByPublish']);

        fireEvent.click(screen.getByTestId('flow-form-submit'));

        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        expect(JSON.stringify(submitFn.mock.calls[0][0])).not.toContain('Comprar producto digital');
    });

    it('update mode whose flow did not load shows the load failure and no fieldset: the placeholder is not a published label', async () => {
        const get = vi.fn().mockResolvedValue({ ok: false, error: { family: 'flows', kind: 'detail', issues: [] } });
        setDefaultFlowsFetcher({ list: vi.fn(), get, create: vi.fn(), update: vi.fn(), delete: vi.fn(), listRuns: vi.fn() } as never);

        render(wrap(<FlowForm flow="comprar_flow" />, 'en'));
        await waitFor(() => expect(get).toHaveBeenCalled());
        expect(await screen.findByTestId('resource-load-error-flows')).toBeInTheDocument();
        expect(screen.queryByTestId('flow-form')).toBeNull();

        expect(document.querySelectorAll('[data-testid^="flow-form-locale-"]')).toHaveLength(0);
    });

    it('create mode shows the note and no locale fieldset: a flow being created has no published label', () => {
        render(wrap(<FlowForm />, 'en'));

        expect(screen.getByTestId('flow-form-labels-note').textContent).toBe(defaultMessages.en['common.labelsSetByPublish']);
        expect(document.querySelectorAll('[data-testid^="flow-form-locale-"]')).toHaveLength(0);
    });
});
