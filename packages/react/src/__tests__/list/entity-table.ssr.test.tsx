// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * SSR safety test — Spec 014 SC-020 / FR-H07.
 *
 * Renders <EntityTable> with renderToString in a context where `window` is
 * undefined to assert no `window`/`history`/DOM access at module-init or
 * during the first synchronous render. URL sync paths must be gated behind
 * `useEffect` + `typeof window === 'undefined'` early-return.
 *
 * Strategy: temporarily delete `window` from the test global, render, then
 * restore. We target the module-init + first synchronous render — useEffect
 * does not run during renderToString, so window absence cannot leak into
 * the SSR output.
 */
// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EntityTable, EntityProvider, PrimitivesProvider } from '../../index.js';
import { testPrimitives } from '../test-primitives.js';

function makeCatalog(): import('@zarel-ai/sdk').UserToolCatalog {
    return {
        tenant_name: 'support',
        user_name: 'alice',
        user_roles: ['admin'],
        entities: [
            {
                entity_name: 'tasks',
                entity_label: 'Tasks',
                fields: [
                    { name: 'title', type: 'string', required: true, label: 'Title' },
                ],
                actions: [
                    { action: 'list', owned_only: false },
                ],
                tool_names: [],
            },
        ],
        roles: [],
        flows: [],
        admin_sections: [],
    };
}

describe('SSR safety (SC-020)', () => {
    it('renders <EntityTable> via renderToString without throwing in node env', () => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false, gcTime: 0 } },
        });
        const html = renderToString(
            <PrimitivesProvider value={testPrimitives}>
                <QueryClientProvider client={client}>
                    <EntityProvider entity="tasks" catalog={makeCatalog()}>
                        <EntityTable entity="tasks" />
                    </EntityProvider>
                </QueryClientProvider>
            </PrimitivesProvider>,
        );
        expect(html).toContain('entity-table');
    });

    it('renders <EntityTable urlSync /> via renderToString without throwing', () => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false, gcTime: 0 } },
        });
        const html = renderToString(
            <PrimitivesProvider value={testPrimitives}>
                <QueryClientProvider client={client}>
                    <EntityProvider entity="tasks" catalog={makeCatalog()}>
                        <EntityTable entity="tasks" urlSync />
                    </EntityProvider>
                </QueryClientProvider>
            </PrimitivesProvider>,
        );
        expect(html).toContain('entity-table');
    });
});
