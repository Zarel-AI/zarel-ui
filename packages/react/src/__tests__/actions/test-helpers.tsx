// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Shared harness for M5 action tests (mock catalog, mock actions fetcher, QueryClient wrapper).

import { vi, type Mock } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type {
    UserToolCatalog,
    UserVisibleActionTool,
} from '@zarel-ai/sdk';
import {
    EntityProvider,
    setDefaultEntityCatalogFetcher,
} from '../../index.js';
import { setDefaultActionsFetcher, type ActionsFetcher } from '../../actions/actions-fetcher.js';

export function makeAction(overrides: Partial<UserVisibleActionTool> & { name: string; entity: string }): UserVisibleActionTool {
    return {
        name: overrides.name,
        entity: overrides.entity,
        verb: overrides.verb ?? 'update',
        intent_type: overrides.intent_type ?? `action.${overrides.name}`,
        provenance: overrides.provenance ?? 'native',
        // What the action writes: its form's whole input. A fixture's form offers both fields of `orders`.
        writes: overrides.writes ?? ['title', 'note'],
        ...(overrides.description !== undefined ? { description: overrides.description } : {}),
    };
}

export function buildCatalogWithActions(
    actions: UserVisibleActionTool[],
    entityName: string = 'orders',
    /** The TOOL surface, when a test needs it to differ from the dispatchable one. */
    exposedOnly?: UserVisibleActionTool[],
): UserToolCatalog {
    return {
        tenant_name: 'demo',
        user_name: 'alice',
        user_roles: ['admin'],
        entities: [
            {
                entity_name: entityName,
                entity_label: entityName,
                fields: [],
                actions: [{ action: 'create', owned_only: false }, { action: 'update', owned_only: false }, { action: 'delete', owned_only: false }],
                tool_names: [],
            },
        ],
        // BOTH FIELDS, the way a real catalogue carries them. `actions[]` is the TOOL
        // surface — what `mcp-server` registers as an MCP alias — and `dispatchable_actions[]` is
        // every action the actor may dispatch BY NAME. These buttons read the second: an
        // unexposed action has no tool and is still dispatchable, and the bare `/runtime/records`
        // surface answers `action_required` for a verb carrying a named action, so a button
        // missing here would leave that verb with no path at all.
        //
        // THE TWO LISTS ARE NOT THE SAME LIST, and a harness that made them one is why reverting
        // the providers' read to `catalog.actions` survived every UI clause. `exposedOnly` is the
        // narrower tool surface; the default keeps them equal because most suites are about the
        // buttons, and `entity-actions-dispatchable.test.tsx` is where they are held apart.
        actions: exposedOnly ?? actions,
        dispatchable_actions: actions,
        roles: [],
        flows: [],
        admin_sections: [],
    };
}

export interface MockActionsFetcher {
    // The third arg carries the ADR-0127 US3 consent token on a confirming
    // retry; typed here so a test can assert what the retry actually sent.
    dispatch: Mock<ActionsFetcher['dispatch']>;
}

export function installMockFetcher(overrides?: Partial<MockActionsFetcher>): MockActionsFetcher {
    const mock: MockActionsFetcher = {
        dispatch: overrides?.dispatch ?? vi.fn<ActionsFetcher['dispatch']>(async (name) => ({
            success: true as const,
            data: { id: 1, name },
            resolved_via_action: name,
        })),
    };
    setDefaultActionsFetcher(mock);
    return mock;
}

export function uninstallMockFetcher(): void {
    setDefaultActionsFetcher(undefined);
    setDefaultEntityCatalogFetcher(undefined);
}

export function makeQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: { retry: false, gcTime: 0 },
            mutations: { retry: false },
        },
    });
}

export interface RenderEnvProps {
    client?: QueryClient;
    catalog?: UserToolCatalog;
    children: ReactNode;
    entity?: string;
    skipEntityProvider?: boolean;
}

export function RenderEnv(props: RenderEnvProps): React.JSX.Element {
    const client = props.client ?? makeQueryClient();
    const catalog = props.catalog ?? buildCatalogWithActions([]);
    const tree = props.skipEntityProvider
        ? props.children
        : (
            <EntityProvider entity={props.entity ?? 'orders'} catalog={catalog}>
                {props.children}
            </EntityProvider>
        );
    return <QueryClientProvider client={client}>{tree}</QueryClientProvider>;
}
