// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
export type { UserPreferences } from './preferences-context.js';
export { defaultPreferences } from './preferences-context.js';
export { PreferencesProvider } from './preferences-provider.js';
export type { PreferencesProviderProps } from './preferences-provider.js';
export { usePreferences } from './use-preferences.js';
export {
    PersistedPreferencesProvider,
    PREFERENCES_STORAGE_KEY,
    detectInitialLanguage,
    readStoredPreferences,
    usePreferenceSetters,
} from './persisted-preferences.js';
export type { PreferenceSetters } from './persisted-preferences.js';
