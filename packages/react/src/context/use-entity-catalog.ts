// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { UserToolCatalog } from '@zarel-ai/sdk';

// Module-level default-fetcher registry consumed by the auto-fetch path.
// Kept free of `@tanstack/react-query` so consumers that always pass
// `catalog` to <EntityProvider> never pay for that dependency at module
// resolution time (FR-D10). The actual react-query-backed hook lives in
// `./auto-fetch-provider`, which is only loaded via `React.lazy` when the
// auto-fetch path is used.

export interface UseEntityCatalogOptions {
    /**
     * Async function that returns the user's tool catalog. Typically wraps
     * `new Zarel({...}).tools.userCatalog()` or equivalent.
     */
    fetcher?: () => Promise<UserToolCatalog>;
}

export interface UseEntityCatalogResult {
    catalog: UserToolCatalog | undefined;
    loading: boolean;
    error: Error | null;
}

let defaultFetcher: (() => Promise<UserToolCatalog>) | undefined;

export function setDefaultEntityCatalogFetcher(
    fetcher: (() => Promise<UserToolCatalog>) | undefined,
): void {
    defaultFetcher = fetcher;
}

export function getDefaultEntityCatalogFetcher(): (() => Promise<UserToolCatalog>) | undefined {
    return defaultFetcher;
}
