// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityProvider } from '../../context/entity-provider.js';
import { useEntityContext } from '../../context/entity-context.js';
import { setDefaultEntityCatalogFetcher } from '../../context/use-entity-catalog.js';

const tasksCatalog: UserToolCatalog = {
    tenant_name: 'demo',
    user_name: 'alice',
    user_roles: ['member'],
    entities: [
        {
            entity_name: 'tasks',
            entity_label: 'Tasks',
            actions: [
                { action: 'read', owned_only: false },
                { action: 'update', owned_only: false },
            ],
            fields: [
                { name: 'title', type: 'string', required: true, label: 'Title' },
                { name: 'due_date', type: 'date', required: false, label: 'Due' },
            ],
            tool_names: ['list_tasks'],
        },
    ],
    roles: [],
    flows: [],
    admin_sections: [],
};

function ContextProbe(): JSX.Element {
    const ctx = useEntityContext();
    return (
        <div>
            <span data-testid="entity">{ctx.entity}</span>
            <span data-testid="loading">{String(ctx.loading)}</span>
            <span data-testid="error">{ctx.error ? ctx.error.message : ''}</span>
            <span data-testid="field-count">{ctx.fields.size}</span>
            <span data-testid="title-type">{ctx.fields.get('title')?.type ?? ''}</span>
        </div>
    );
}

function withQueryClient(children: React.ReactNode): JSX.Element {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('EntityProvider — catalog prop direct use (FR-D03)', () => {
    it('exposes resolved fields for the requested entity', () => {
        render(
            withQueryClient(
                <EntityProvider entity="tasks" catalog={tasksCatalog}>
                    <ContextProbe />
                </EntityProvider>,
            ),
        );
        expect(screen.getByTestId('entity').textContent).toBe('tasks');
        expect(screen.getByTestId('loading').textContent).toBe('false');
        expect(screen.getByTestId('error').textContent).toBe('');
        expect(screen.getByTestId('field-count').textContent).toBe('2');
        expect(screen.getByTestId('title-type').textContent).toBe('string');
    });

    it('reports an error when the requested entity is missing (FR-D05)', () => {
        render(
            withQueryClient(
                <EntityProvider entity="ghost" catalog={tasksCatalog}>
                    <ContextProbe />
                </EntityProvider>,
            ),
        );
        expect(screen.getByTestId('error').textContent).toMatch(/not in user catalog/);
        expect(screen.getByTestId('field-count').textContent).toBe('0');
    });

    it('does not refetch when catalog reference changes per render (FR-D09)', () => {
        const fetcher = vi.fn(async () => tasksCatalog);
        setDefaultEntityCatalogFetcher(fetcher);
        try {
            const { rerender } = render(
                withQueryClient(
                    <EntityProvider entity="tasks" catalog={tasksCatalog}>
                        <ContextProbe />
                    </EntityProvider>,
                ),
            );
            // New object identity each render
            rerender(
                withQueryClient(
                    <EntityProvider entity="tasks" catalog={{ ...tasksCatalog }}>
                        <ContextProbe />
                    </EntityProvider>,
                ),
            );
            expect(fetcher).not.toHaveBeenCalled();
        } finally {
            setDefaultEntityCatalogFetcher(undefined);
        }
    });

});

describe('EntityProvider — auto-fetch path (FR-D04)', () => {
    it('fetches the catalog when prop is omitted', async () => {
        const fetcher = vi.fn(async () => tasksCatalog);
        setDefaultEntityCatalogFetcher(fetcher);
        try {
            render(
                withQueryClient(
                    <EntityProvider entity="tasks">
                        <ContextProbe />
                    </EntityProvider>,
                ),
            );
            await waitFor(() => {
                expect(screen.getByTestId('field-count').textContent).toBe('2');
            });
            expect(fetcher).toHaveBeenCalled();
        } finally {
            setDefaultEntityCatalogFetcher(undefined);
        }
    });
});
