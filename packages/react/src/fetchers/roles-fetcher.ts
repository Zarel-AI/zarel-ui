// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T023 / Spec-045 T020 — roles fetcher registry.
 *
 * After Spec-045, `list()` and `get()` return `Promise<Result<…, ParseError>>`
 * (FR-001 / FR-002). Mutations stay throw-style — they are called from
 * form submits with their own error handling.
 */
import type { RoleEdit } from '../forms/types';
import type { Result, ParseError, Role } from './schemas';

export interface RolesFetcher {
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
