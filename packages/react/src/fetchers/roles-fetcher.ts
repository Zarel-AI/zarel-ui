// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T023 / Spec-045 T020 — roles fetcher registry.
 *
 * After Spec-045, `list()` and `get()` return `Promise<Result<…, ParseError>>`
 * (FR-001 / FR-002). Mutations stay throw-style — they are called from
 * form submits with their own error handling.
 */
import type { RoleEdit } from '../forms/types.js';
import type { Result, ParseError, Role } from './schemas/index.js';

/**
 * One grant a role holds: the part of the contract it governs (`on`, e.g. `records/orders`) and the
 * statements it allows there. A statement is a bare action name or an object keyed by it, which is
 * how the contract declares an action narrowed by fields, scope or a condition.
 */
export interface RoleGrantView {
    readonly on: string;
    readonly actions: ReadonlyArray<string | Readonly<Record<string, unknown>>>;
}

/** A role's declared grants. A role that holds none is absent from the list. */
export interface RoleGrantsView {
    readonly role: string;
    readonly grants: ReadonlyArray<RoleGrantView>;
}

export interface RolesFetcher {
    /** How many people currently hold each role, by role name. A role nobody holds may be absent. */
    holders(): Promise<Readonly<Record<string, number>>>;
    /** What every role may do, as the contract declares it. */
    grants(): Promise<ReadonlyArray<RoleGrantsView>>;
    list(): Promise<Result<ReadonlyArray<Role>, ParseError>>;
    get(name: string): Promise<Result<Role, ParseError>>;
    create(data: RoleEdit): Promise<RoleEdit>;
    update(name: string, data: RoleEdit): Promise<RoleEdit>;
    delete(name: string): Promise<void>;
}

let defaultRolesFetcher: RolesFetcher | undefined;

export function setDefaultRolesFetcher(fetcher: RolesFetcher | undefined): void {
    defaultRolesFetcher = fetcher;
}

export function getDefaultRolesFetcher(): RolesFetcher | undefined {
    return defaultRolesFetcher;
}

export function requireDefaultRolesFetcher(): RolesFetcher {
    if (!defaultRolesFetcher) {
        throw new Error('roles.fetcherNotConfigured');
    }
    return defaultRolesFetcher;
}
