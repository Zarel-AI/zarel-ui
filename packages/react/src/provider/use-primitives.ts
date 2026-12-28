// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// spec-036 / FR-015: usePrimitives() throws synchronously when called without an
// ancestor <PrimitivesProvider>. Error message names the package, the missing
// symbol, and the corrective action. No silent fallback, no warning path,
// identical behavior in dev and prod.
import { useContext } from 'react';
import { PrimitivesContext } from './primitives-provider.js';
import type { Primitives } from './primitives.js';

export function usePrimitives(): Primitives {
    const value = useContext(PrimitivesContext);
    if (value === null) {
        throw new Error('common.primitivesProviderMissing');
    }
    return value;
}
