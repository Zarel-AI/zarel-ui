// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T088 / US4 — <FlowList> tests.
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowList } from '../../list/flow-list.js';
import { setDefaultFlowsFetcher } from '../../fetchers/flows-fetcher.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import type { Flow } from '../../fetchers/schemas/index.js';

function wrap(ui: React.ReactElement, locale: 'en' | 'es' = 'en'): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale, t: (k) => k }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

const TRIGGER = { type: 'headless' } as const;

const FLOWS: ReadonlyArray<Flow> = [
    {
        name: 'process_refund',
        i18n: { en: { label: 'Process Refund' }, es: { label: 'Procesar Reembolso' } },
        trigger: TRIGGER,
        steps: [
            { name: 'validate', capability: 'tool.validate', input: {} },
            { name: 'confirm', capability: 'llm.complete', input: {} },
        ],
    },
    {
        name: 'notify_overdue',
        i18n: { en: { label: 'Notify Overdue' } },
        trigger: TRIGGER,
        steps: [{ name: 'lookup', capability: 'tool.query', input: {} }],
    },
];

describe('<FlowList> (US4)', () => {
    beforeEach(() => setDefaultFlowsFetcher(undefined));

    it('shows fetcher-not-configured when no fetcher is set', async () => {
        render(wrap(<FlowList />));
        await waitFor(() => expect(screen.queryByTestId('flow-list-not-configured')).not.toBeNull(), { timeout: 5000 });
    });

    it('renders the empty state when the fetcher returns []', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn().mockResolvedValue({ ok: true, value: [] } as never),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn(),
        });
        render(wrap(<FlowList />));
        await waitFor(() => expect(screen.queryByTestId('flow-list-empty')).not.toBeNull());
    });

    it('renders rows with EN labels in the en locale + step count', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn().mockResolvedValue({ ok: true, value: FLOWS } as never),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn(),
        });
        render(wrap(<FlowList />, 'en'));
        await waitFor(() => expect(screen.getByTestId('flow-list-items')).toBeInTheDocument());
        expect(screen.getByTestId('flow-list-item-process_refund').textContent).toContain('Process Refund');
        expect(screen.getByTestId('flow-list-step-count-process_refund').textContent).toContain('2 steps');
    });

    it('renders rows with ES labels when locale=es with en-fallback', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn().mockResolvedValue({ ok: true, value: FLOWS } as never),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn(),
        });
        render(wrap(<FlowList />, 'es'));
        await waitFor(() => expect(screen.getByTestId('flow-list-items')).toBeInTheDocument());
        expect(screen.getByTestId('flow-list-item-process_refund').textContent).toContain('Procesar Reembolso');
        // en-fallback for notify_overdue (no es label)
        expect(screen.getByTestId('flow-list-item-notify_overdue').textContent).toContain('Notify Overdue');
    });

    it('fires onSelect and onCreate', async () => {
        setDefaultFlowsFetcher({
            list: vi.fn().mockResolvedValue({ ok: true, value: FLOWS } as never),
            get: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            listRuns: vi.fn(),
        });
        const onSelect = vi.fn();
        const onCreate = vi.fn();
        render(wrap(<FlowList onSelect={onSelect} onCreate={onCreate} />));
        await waitFor(() => expect(screen.getByTestId('flow-list-items')).toBeInTheDocument());
        fireEvent.click(screen.getByTestId('flow-list-item-process_refund').querySelector('button')!);
        expect(onSelect).toHaveBeenCalledWith('process_refund');
        fireEvent.click(screen.getByTestId('flow-list-new'));
        expect(onCreate).toHaveBeenCalled();
    });
});
