// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { EntityContext } from './entity-context.js';
import { getDefaultEntityCatalogFetcher } from './use-entity-catalog.js';
import { useUserToolCatalog } from './use-user-tool-catalog.js';
import { buildContextValue } from './build-context-value.js';

// Auto-fetch path for <EntityProvider>. This module is intentionally NOT
// imported statically by `entity-provider.tsx` — the parent loads it via
// `React.lazy` so that consumers who always pass the `catalog` prop never
// require `@tanstack/react-query` to be resolvable at module-load time
// (FR-D10).

interface AutoFetchProviderProps {
    entity: string;
    children: React.ReactNode;
}

// Caller omits `catalog`. We invoke react-query via the useUserToolCatalog
// hook. A QueryClientProvider ancestor is required; when missing,
// react-query throws a clear runtime error from useQuery itself.
function AutoFetchProvider(props: AutoFetchProviderProps): React.JSX.Element {
    const { entity, children } = props;
    const { catalog, loading, error } = useUserToolCatalog(getDefaultEntityCatalogFetcher());
    const value = React.useMemo(
        () => buildContextValue(entity, catalog, loading, error),
        [entity, catalog, loading, error],
    );
    return <EntityContext.Provider value={value}>{children}</EntityContext.Provider>;
}

export default AutoFetchProvider;
