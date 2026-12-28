// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * What a role is worth showing beside its name: how many people hold it and a summary of what it may
 * do. Both are one read each for ALL roles, shared by the list and the detail through one query key,
 * so a page showing both asks once.
 */
import { useQuery } from '@tanstack/react-query';
import { requireDefaultRolesFetcher, type RoleGrantsView } from '../fetchers/roles-fetcher.js';

export interface RoleAccess {
    /** People holding the role; `undefined` while it is not known (loading, or the read failed). */
    readonly holders: (role: string) => number | undefined;
    /** What the role may do, as `on → actions` rows; `undefined` while not known, `[]` for a role with no grant. */
    readonly summary: (role: string) => ReadonlyArray<RoleAccessRow> | undefined;
}

export interface RoleAccessRow {
    readonly on: string;
    readonly actions: ReadonlyArray<string>;
}

/** A statement's action name: the string itself, or the single key of the object that narrows it. */
function actionName(statement: string | Readonly<Record<string, unknown>>): string {
    return typeof statement === 'string' ? statement : (Object.keys(statement)[0] ?? '');
}

/** The distinct, non-empty action names of a grant's statements, in declared order. */
export function summarizeGrants(view: RoleGrantsView): ReadonlyArray<RoleAccessRow> {
    return view.grants.map((g) => ({
        on: g.on,
        actions: [...new Set(g.actions.map(actionName).filter((a) => a !== ''))],
    }));
}

export function useRoleAccess(): RoleAccess {
    const holders = useQuery({
        queryKey: ['@zarel-ai/react', 'roles', 'holders'] as const,
        queryFn: () => requireDefaultRolesFetcher().holders(),
    });
    const grants = useQuery({
        queryKey: ['@zarel-ai/react', 'roles', 'grants'] as const,
        queryFn: () => requireDefaultRolesFetcher().grants(),
    });
    return {
        holders: (role): number | undefined => {
            if (holders.data === undefined) return undefined;
            return Object.prototype.hasOwnProperty.call(holders.data, role) ? holders.data[role] : 0;
        },
        summary: (role): ReadonlyArray<RoleAccessRow> | undefined => {
            if (grants.data === undefined) return undefined;
            const view = grants.data.find((g) => g.role === role);
            return view === undefined ? [] : summarizeGrants(view);
        },
    };
}
