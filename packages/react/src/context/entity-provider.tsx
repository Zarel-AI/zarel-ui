// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityContext, type EntityProviderProps } from './entity-context.js';
import { buildContextValue } from './build-context-value.js';

// `AutoFetchProvider` is loaded lazily so that consumers who always supply
// the `catalog` prop never trigger module resolution of
// `@tanstack/react-query` (FR-D10). The auto-fetch chunk — including its
// react-query import — is only fetched the first time the auto-fetch
// branch renders.
const AutoFetchProvider = React.lazy(() => import('./auto-fetch-provider.js'));

// Branch A: caller passes `catalog` directly. No react-query, no QueryClient
// needed. Reference stability of `catalog` is intentionally NOT required
// (FR-D09).
function DirectProvider(props: {
    entity: string;
    catalog: UserToolCatalog;
    children: React.ReactNode;
}): React.JSX.Element {
    const { entity, catalog, children } = props;
    const value = React.useMemo(
        () => buildContextValue(entity, catalog, false, null),
        [entity, catalog],
    );
    return <EntityContext.Provider value={value}>{children}</EntityContext.Provider>;
}

export function EntityProvider(props: EntityProviderProps): React.JSX.Element {
    const { entity, catalog, children } = props;

    // THE SUSPENSE FALLBACK IS THE BUILDER'S OWN `!catalog` BRANCH — it was a third hand-written
    // copy of those eight keys, and the site the extraction to `build-context-value.ts` missed.
    // `loading: true, error: null` is what the lazy chunk has not answered yet.
    //
    // Memoised because both sibling paths are: an object literal built inline hands
    // `EntityContext.Provider` a new identity on every render while the chunk is suspended, and
    // every `useEntityContext()` consumer re-renders for it. ABOVE the early return, because a
    // hook placed after one runs on only some renders — `catalog` can arrive between two.
    const fallbackValue = React.useMemo(
        () => buildContextValue(entity, undefined, true, null),
        [entity],
    );

    if (catalog !== undefined) {
        return (
            <DirectProvider entity={entity} catalog={catalog}>
                {children}
            </DirectProvider>
        );
    }

    return (
        <React.Suspense
            fallback={
                <EntityContext.Provider value={fallbackValue}>
                    {children}
                </EntityContext.Provider>
            }
        >
            <AutoFetchProvider entity={entity}>
                {children}
            </AutoFetchProvider>
        </React.Suspense>
    );
}
