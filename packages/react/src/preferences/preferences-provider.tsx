// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { ReactNode } from 'react';
import { PreferencesContext, type UserPreferences } from './preferences-context.js';

export interface PreferencesProviderProps {
    value: UserPreferences;
    children: ReactNode;
}

export function PreferencesProvider({ value, children }: PreferencesProviderProps): React.JSX.Element {
    return (
        <PreferencesContext.Provider value={value}>
            {children}
        </PreferencesContext.Provider>
    );
}
