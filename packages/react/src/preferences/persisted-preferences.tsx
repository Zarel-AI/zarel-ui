// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
//
// The one store of a single-page app's preferences: theme, language, and whether the sidebar is
// collapsed. They live on the device, under one key — and storage is per origin, so two apps on two
// hosts each keep their own.
//
// It persists to `localStorage`, applies the `light` / `dark` class on <html> so a theme's tokens
// cascade, follows the OS while the theme is `system`, and feeds `PreferencesProvider`, so every
// `usePreferences()` reader sees the same values. Storage may be absent, blocked or corrupt: every
// such case reads as "nothing persisted" and a refused write is dropped, never thrown — this runs
// during bootstrap, before any error boundary exists.
//
// `readStoredPreferences()` is the same read the provider starts from. Code outside React that
// needs the language before the provider mounts reads it there, so the two cannot disagree.

import * as React from 'react';
import { PreferencesProvider } from './preferences-provider.js';
import type { UserPreferences } from './preferences-context.js';

export const PREFERENCES_STORAGE_KEY = 'zarel-preferences';

type Theme = UserPreferences['theme'];
type Language = UserPreferences['language'];

export interface PreferenceSetters {
    readonly setTheme: (theme: Theme) => void;
    readonly setLanguage: (language: Language) => void;
    readonly setSidebarCollapsed: (collapsed: boolean) => void;
}

const SettersContext = React.createContext<PreferenceSetters | null>(null);

export function usePreferenceSetters(): PreferenceSetters {
    const ctx = React.useContext(SettersContext);
    if (!ctx) throw new Error('usePreferenceSetters: no ancestor <PersistedPreferencesProvider>');
    return ctx;
}

/** The browser's suggestion when nothing is persisted: Spanish for an `es*` browser, else English. */
export function detectInitialLanguage(): Language {
    if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es')) {
        return 'es';
    }
    return 'en';
}

/** What is persisted, field by field; a field that is missing or not recognised reads as its default. */
export function readStoredPreferences(): UserPreferences {
    let parsed: Partial<Record<keyof UserPreferences, unknown>> = {};
    try {
        const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
        const value: unknown = raw === null ? null : JSON.parse(raw);
        // Only an object carries preferences. `null`, a number or an array parses fine and would
        // throw (or read nonsense) below — at module load in both SPAs, before any error boundary.
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) parsed = value as typeof parsed;
    } catch {
        // absent, blocked or corrupt storage — nothing persisted
    }
    return {
        theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'system',
        language: parsed.language === 'en' || parsed.language === 'es' ? parsed.language : detectInitialLanguage(),
        sidebar_collapsed: parsed.sidebar_collapsed === true,
    };
}

function persist(preferences: UserPreferences): void {
    try {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
        // best-effort; preferences are not worth failing a render over
    }
}

function prefersDark(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeClass(theme: Theme): void {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme === 'system' ? (prefersDark() ? 'dark' : 'light') : theme);
}

export function PersistedPreferencesProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
    const [preferences, setPreferences] = React.useState<UserPreferences>(readStoredPreferences);

    const update = React.useCallback((patch: Partial<UserPreferences>): void => {
        setPreferences((current) => {
            const next = { ...current, ...patch };
            persist(next);
            return next;
        });
    }, []);

    const setters = React.useMemo<PreferenceSetters>(() => ({
        setTheme: (theme): void => update({ theme }),
        setLanguage: (language): void => update({ language }),
        setSidebarCollapsed: (sidebar_collapsed): void => update({ sidebar_collapsed }),
    }), [update]);

    React.useEffect(() => {
        applyThemeClass(preferences.theme);
    }, [preferences.theme]);

    // While on `system`, follow the OS as it changes.
    React.useEffect(() => {
        if (preferences.theme !== 'system' || typeof window.matchMedia !== 'function') return undefined;
        const query = window.matchMedia('(prefers-color-scheme: dark)');
        const follow = (): void => applyThemeClass('system');
        query.addEventListener('change', follow);
        return (): void => query.removeEventListener('change', follow);
    }, [preferences.theme]);

    return (
        <SettersContext.Provider value={setters}>
            <PreferencesProvider value={preferences}>{children}</PreferencesProvider>
        </SettersContext.Provider>
    );
}

