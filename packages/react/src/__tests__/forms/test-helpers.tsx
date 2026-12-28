// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Shared harness for form tests (mock catalog, mock SDK, QueryClient wrapper).

import { vi, type Mock } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { FieldToolDefinition, UserToolCatalog } from '@zarel-ai/sdk';
import {
    EntityProvider,
    setDefaultEntityCatalogFetcher,
} from '../../index.js';
import { setDefaultRecordsFetcher, type RecordsFetcher } from '../../records/records-fetcher.js';
import { FieldConstraintProvider } from '../../validation/field-constraint-provider.js';
import type { FieldConstraintChecker } from '../../validation/field-constraint-checker.js';

export const TASKS_FIELDS: FieldToolDefinition[] = [
    {
        name: 'title',
        type: 'string',
        required: true,
        label: 'Title',
        constraints: { min_length: 3 },
    },
    {
        name: 'due_date',
        type: 'date',
        required: false,
        label: 'Due date',
    },
    {
        name: 'priority',
        type: 'enum',
        required: false,
        label: 'Priority',
        options: ['low', 'medium', 'high'],
    },
];

export function buildCatalog(fields: FieldToolDefinition[] = TASKS_FIELDS): UserToolCatalog {
    return {
        tenant_name: 'support',
        user_name: 'alice',
        user_roles: ['admin'],
        entities: [
            {
                entity_name: 'tasks',
                entity_label: 'Tasks',
                fields,
                actions: [
                    { action: 'create', owned_only: false },
                    { action: 'update', owned_only: false },
                    { action: 'read', owned_only: false },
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

// EACH MOCK IS TYPED AS A MOCK OF THE METHOD IT STANDS IN FOR. `ReturnType<typeof
// vi.fn>` — the bare, un-parameterised overload — resolves to `Mock<(...args: any[])
// => void>` under vitest 5, and a VOID return is why `mockImplementation(async …)`
// was reported as a promise where none was expected. The mocks always returned
// promises; only their declared type said otherwise, and it said so about `any`.
export interface MockSdk {
    get: Mock<RecordsFetcher['get']>;
    create: Mock<RecordsFetcher['create']>;
    update: Mock<RecordsFetcher['update']>;
    list: Mock<RecordsFetcher['list']>;
}

export function installMockSdk(overrides?: Partial<MockSdk>): MockSdk {
    const mock: MockSdk = {
        get: overrides?.get ?? vi.fn<RecordsFetcher['get']>(async (_e, id) => ({ id: Number(id), title: 'Existing', due_date: undefined, priority: undefined })),
        create: overrides?.create ?? vi.fn<RecordsFetcher['create']>(async (_e, data) => ({ id: 1, ...data })),
        update: overrides?.update ?? vi.fn<RecordsFetcher['update']>(async (_e, id, patch) => ({ id: Number(id), ...patch })),
        list: overrides?.list ?? vi.fn<RecordsFetcher['list']>(async () => ({ records: [], total: 0 })),
    };
    setDefaultRecordsFetcher(mock);
    return mock;
}

export function uninstallMockSdk(): void {
    setDefaultRecordsFetcher(undefined);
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

/**
 * The scripted constraint predicate every form test renders under (spec
 * 20260818-injected-constraint-checker). A real consumer mounts
 * `<FieldConstraintProvider value={checkFieldConstraints}>`; this package may not import that
 * function (spec-036 FR-001 / ADR-0093), so the harness scripts the ONE answer the fixtures need.
 *
 * It is a LOOKUP, not a predicate: `'a'` on `title` is the value these tests type when they want a
 * rejection, and every other value is clean. Re-implementing `min_length` here would put a second
 * copy of the rule back into the package this spec removed one from, and a test asserting against
 * its own copy proves nothing about the registry.
 */
export const scriptedConstraintChecker: FieldConstraintChecker = {
    deferred: () => [],
    check: (field, value) => (
        field.name === 'title' && value === 'a'
            ? { outcome: 'checked', violations: [{ rule: 'min_length', expected: 3, actual: 1 }] }
            : { outcome: 'checked', violations: [] }
    ),
};

export interface RenderEnvProps {
    client?: QueryClient;
    catalog?: UserToolCatalog;
    children: ReactNode;
    skipEntityProvider?: boolean;
    entity?: string;
    checkConstraints?: FieldConstraintChecker;
}

export function RenderEnv(props: RenderEnvProps): React.JSX.Element {
    const client = props.client ?? makeQueryClient();
    const catalog = props.catalog ?? buildCatalog();
    const tree = props.skipEntityProvider
        ? props.children
        : (
            <EntityProvider entity={props.entity ?? 'tasks'} catalog={catalog}>
                {props.children}
            </EntityProvider>
        );
    return (
        <QueryClientProvider client={client}>
            <FieldConstraintProvider value={props.checkConstraints ?? scriptedConstraintChecker}>
                {tree}
            </FieldConstraintProvider>
        </QueryClientProvider>
    );
}
