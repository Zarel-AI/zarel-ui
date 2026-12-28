// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { createContext, type ReactNode } from 'react';
import type { Primitives } from './primitives.js';

export const PrimitivesContext = createContext<Primitives | null>(null);

export interface PrimitivesProviderProps {
    value: Primitives;
    children: ReactNode;
}

export function PrimitivesProvider({ value, children }: PrimitivesProviderProps): React.JSX.Element {
    return (
        <PrimitivesContext.Provider value={value}>
            {children}
        </PrimitivesContext.Provider>
    );
}
