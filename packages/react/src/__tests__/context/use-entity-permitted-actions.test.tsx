// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityProvider } from '../../context/entity-provider.js';
import { useEntityPermittedActions } from '../../context/use-entity-permitted-actions.js';

// Mirrors accounts.yaml: platform_admin holds create/read/update/list on
// `plans` but NOT delete — so a generic records UI must not offer delete.
const catalog: UserToolCatalog = {
    tenant_name: 'accounts',
    user_name: 'admin',
    user_roles: ['platform_admin'],
    entities: [
        {
            entity_name: 'plans',
            entity_label: 'Plans',
            actions: [
                { action: 'create', owned_only: false },
                { action: 'read', owned_only: false },
                // `update` carries a named action, so its generic write is refused.
                { action: 'update', owned_only: false, requires_named_action: true },
                { action: 'list', owned_only: false },
            ],
            fields: [],
            tool_names: [],
        },
    ],
    roles: [],
    flows: [],
    admin_sections: [],
};

function Probe(): JSX.Element {
    const perms = useEntityPermittedActions();
    return (
        <div>
            <span data-testid="ready">{String(perms.ready)}</span>
            <span data-testid="update">{String(perms.can('update'))}</span>
            <span data-testid="delete">{String(perms.can('delete'))}</span>
            <span data-testid="update-named">{String(perms.requiresNamedAction('update'))}</span>
            <span data-testid="create-named">{String(perms.requiresNamedAction('create'))}</span>
        </div>
    );
}

function withQueryClient(children: React.ReactNode): JSX.Element {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useEntityPermittedActions', () => {
    it('permits granted verbs and denies ungranted (no delete on plans)', () => {
        render(withQueryClient(
            <EntityProvider entity="plans" catalog={catalog}>
                <Probe />
            </EntityProvider>,
        ));
        expect(screen.getByTestId('ready').textContent).toBe('true');
        expect(screen.getByTestId('update').textContent).toBe('true');
        expect(screen.getByTestId('delete').textContent).toBe('false');
    });

    it('denies every verb when the entity is absent from the user catalog', () => {
        render(withQueryClient(
            <EntityProvider entity="not_in_catalog" catalog={catalog}>
                <Probe />
            </EntityProvider>,
        ));
        expect(screen.getByTestId('update').textContent).toBe('false');
        expect(screen.getByTestId('delete').textContent).toBe('false');
    });

    it('says which verbs carry a named action, and keeps `can` about permission alone', () => {
        render(withQueryClient(
            <EntityProvider entity="plans" catalog={catalog}>
                <Probe />
            </EntityProvider>,
        ));
        expect(screen.getByTestId('update-named').textContent).toBe('true');
        expect(screen.getByTestId('create-named').textContent).toBe('false');
        // The actor still MAY update — through the action. `can` does not answer the routing question.
        expect(screen.getByTestId('update').textContent).toBe('true');
    });
});
