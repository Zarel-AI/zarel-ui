// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { useOptionalEntityContext } from './entity-context.js';
import { useUserToolCatalog } from './use-user-tool-catalog.js';
import { wordingOf, type ContractWording } from './contract-wording.js';

/**
 * The wording of the catalog the surface reads from: the one an enclosing `<EntityProvider>` was
 * given (or fetched), else the user's catalog read through the shared query. A surface under neither
 * reads the declared names.
 */
export function useContractWording(): ContractWording {
    const scoped = useOptionalEntityContext();
    const { catalog } = useUserToolCatalog();
    return React.useMemo(() => scoped?.wording ?? wordingOf(catalog), [scoped, catalog]);
}
