// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
export type { UserPreferences } from './preferences-context';
export { defaultPreferences } from './preferences-context';
export { PreferencesProvider } from './preferences-provider';
export type { PreferencesProviderProps } from './preferences-provider';
export { usePreferences } from './use-preferences';
export {
    PersistedPreferencesProvider,
    PREFERENCES_STORAGE_KEY,
    detectInitialLanguage,
    readStoredPreferences,
    usePreferenceSetters,
} from './persisted-preferences';
export type { PreferenceSetters } from './persisted-preferences';
