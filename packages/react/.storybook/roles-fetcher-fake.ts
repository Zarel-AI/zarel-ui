// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The one fake `RolesFetcher` the role stories share. It is held to the port: `list` and `get` answer the
// `Result` the port declares (Spec-045), and a story that needs a mutation to behave differently names
// just that mutation instead of rebuilding the whole fetcher.
import type { RolesFetcher } from '../src/fetchers/roles-fetcher';
import type { Role } from '../src/fetchers/schemas';
import type { RoleEdit } from '../src/forms/types';

type Mutations = Pick<RolesFetcher, 'create' | 'update' | 'delete'>;

/** A fixture is written as the `RoleEdit` a form edits; the port reads it back as the `Role` the route answers. */
function asRole(edit: RoleEdit): Role {
    return { ...edit, i18n: Object.fromEntries(Object.entries(edit.i18n).map(([locale, block]) => [locale, { ...block }])) };
}

export function rolesFetcherFake(fixtures: ReadonlyArray<RoleEdit>, mutations: Partial<Mutations> = {}): RolesFetcher {
    const roles = fixtures.map(asRole);
    return {
        list: async () => ({ ok: true as const, value: roles }),
        get: async (name): ReturnType<RolesFetcher['get']> => {
            const role = roles.find((r) => r.name === name) ?? roles[0];
            if (role === undefined) throw new Error(`this story's fixture holds no role to answer '${name}'`);
            return { ok: true as const, value: role };
        },
        create: async (data) => data,
        update: async (_name, data) => data,
        delete: async () => undefined,
        holders: async () => ({}),
        grants: async () => [],
        ...mutations,
    };
}
