// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { useQuery } from '@tanstack/react-query';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { getDefaultEntityCatalogFetcher, type UseEntityCatalogResult } from './use-entity-catalog.js';

/**
 * The user's tool catalog, read once through react-query under one key, by every surface that
 * needs it: `<EntityProvider>`'s auto-fetch path and the approval surfaces, which label a request
 * with the entity, field, state and role names the catalog carries in the reader's language. A host
 * that changes language invalidates this key (the Dashboard and the Desk both do).
 *
 * With no fetcher registered it fetches nothing and answers no catalog, so a surface that only
 * reads labels falls back to the declared names.
 */
export const USER_TOOL_CATALOG_KEY = ['@zarel-ai/react', 'user-tool-catalog'] as const;

export function useUserToolCatalog(
    fetcher: (() => Promise<UserToolCatalog>) | undefined = getDefaultEntityCatalogFetcher(),
): UseEntityCatalogResult {
    const query = useQuery<UserToolCatalog>({
        queryKey: USER_TOOL_CATALOG_KEY,
        queryFn: async () => {
            if (!fetcher) {
                throw new Error(
                    '<EntityProvider> was rendered without a `catalog` prop and without '
                    + 'a configured fetcher. Either pass `catalog={...}` directly or '
                    + 'register a fetcher via the `defaultEntityCatalogFetcher` setter.',
                );
            }
            return await fetcher();
        },
        enabled: Boolean(fetcher),
    });
    return {
        catalog: query.data,
        loading: query.isLoading,
        error: (query.error as Error | null) ?? null,
    };
}
