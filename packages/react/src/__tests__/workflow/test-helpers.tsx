// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Shared harness for M6 workflow tests (mock catalog, mock records fetcher,
// QueryClient wrapper). Mirrors the M5 actions test helpers.

import { vi, type Mock } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { NodeProps } from '@xyflow/react';
import type {
    UserToolCatalog,
    UserVisibleTransitionTool,
} from '@zarel-ai/sdk';
import {
    EntityProvider,
    setDefaultEntityCatalogFetcher,
    setDefaultRecordsFetcher,
    type RecordsFetcher,
} from '../../index.js';
import type { StateNodeData, StateNodeType } from '../../workflow/nodes/state-node.js';

export interface MakeTransitionToolInput {
    entity_name: string;
    field_name: string;
    transitions: ReadonlyArray<{ from: string; to: string; requires_reason?: boolean }>;
    target_states?: ReadonlyArray<string>;
    field_label?: string;
    field_description?: string;
}

export function makeTransitionTool(input: MakeTransitionToolInput): UserVisibleTransitionTool {
    return {
        entity_name: input.entity_name,
        field_name: input.field_name,
        request_tool_name: `request_${input.entity_name}_${input.field_name}_transition`,
        list_pending_tool_name: `list_pending_${input.entity_name}_${input.field_name}_transitions`,
        target_states: input.target_states ?? Array.from(new Set(input.transitions.map((t) => t.to))),
        transitions: input.transitions,
        ...(input.field_label !== undefined ? { field_label: input.field_label } : {}),
        ...(input.field_description !== undefined ? { field_description: input.field_description } : {}),
        actor_transitions: [],
        actor_requests: [],
        inspect: false,
    };
}

export function buildCatalogWithTransitions(
    tools: UserVisibleTransitionTool[],
    entityName: string = 'orders',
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
                actions: [
                    { action: 'create', owned_only: false },
                    { action: 'read', owned_only: false },
                    { action: 'update', owned_only: false },
                    { action: 'list', owned_only: false },
                ],
                tool_names: [],
            },
        ],
        transitions: tools,
        roles: [],
        flows: [],
        admin_sections: [],
    };
}

/**
 * The props React Flow hands a custom node, for rendering `StateNode` standalone. The component
 * reads only `id` and `data`; the rest is the closed set `NodeProps` requires, at rest.
 */
export function stateNodeProps(data: StateNodeData, id: string = 'approved'): NodeProps<StateNodeType> {
    return {
        id,
        data,
        type: 'stateNode',
        dragging: false,
        zIndex: 0,
        selectable: true,
        deletable: false,
        selected: false,
        draggable: false,
        isConnectable: false,
        positionAbsoluteX: 0,
        positionAbsoluteY: 0,
    };
}

export interface MockRecordsFetcher {
    get: Mock<RecordsFetcher['get']>;
    list: Mock<RecordsFetcher['list']>;
    create: Mock<RecordsFetcher['create']>;
    update: Mock<RecordsFetcher['update']>;
}

export function installMockRecordsFetcher(
    overrides?: { record?: Record<string, unknown> },
): MockRecordsFetcher {
    const recordPayload = overrides?.record ?? { id: 42, status: 'approved' };
    const mock: MockRecordsFetcher = {
        get: vi.fn<RecordsFetcher['get']>(async () => recordPayload),
        list: vi.fn<RecordsFetcher['list']>(),
        create: vi.fn<RecordsFetcher['create']>(),
        update: vi.fn<RecordsFetcher['update']>(),
    };
    setDefaultRecordsFetcher(mock);
    return mock;
}

export function uninstallMockFetchers(): void {
    setDefaultEntityCatalogFetcher(undefined);
    setDefaultRecordsFetcher(undefined);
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
    const catalog = props.catalog ?? buildCatalogWithTransitions([]);
    const tree = props.skipEntityProvider
        ? props.children
        : (
            <EntityProvider entity={props.entity ?? 'orders'} catalog={catalog}>
                {props.children}
            </EntityProvider>
        );
    return <QueryClientProvider client={client}>{tree}</QueryClientProvider>;
}
