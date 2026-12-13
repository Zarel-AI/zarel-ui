// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { createContext } from 'react';

export interface UserPreferences {
    theme: 'light' | 'dark' | 'system';
    language: 'en' | 'es';
    sidebar_collapsed: boolean;
}

export const defaultPreferences: UserPreferences = Object.freeze({
    theme: 'system',
    language: 'en',
    sidebar_collapsed: false,
});

export const PreferencesContext = createContext<UserPreferences | undefined>(undefined);
