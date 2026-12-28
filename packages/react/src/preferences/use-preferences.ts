// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { useContext } from 'react';
import { PreferencesContext, defaultPreferences, type UserPreferences } from './preferences-context.js';

export function usePreferences(): UserPreferences {
    return useContext(PreferencesContext) ?? defaultPreferences;
}
