// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { isTheme, THEME_STORAGE_KEY, type Theme } from '../theme-boot.js';
import { ThemeMenu, type ThemeMenuLabels } from './preference-menus.js';

interface ThemeContextValue {
    theme: Theme;
    setTheme: (theme: Theme) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({
    children,
    initialTheme,
    onThemeChange,
}: {
    children: React.ReactNode;
    initialTheme?: Theme;
    onThemeChange?: (theme: Theme) => void;
}): React.JSX.Element {
    const [theme, setThemeState] = React.useState<Theme>(() => {
        if (typeof window === 'undefined') return initialTheme ?? 'system';
        // Session preference takes precedence over localStorage fast-path.
        if (initialTheme) {
            localStorage.setItem(THEME_STORAGE_KEY, initialTheme);
            return initialTheme;
        }
        // The stored value is whatever this device kept, so read it against the three themes: anything
        // else reached `classList.add`, and a value with a space in it throws there.
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        return isTheme(stored) ? stored : 'system';
    });

    const setTheme = React.useCallback((newTheme: Theme) => {
        setThemeState(newTheme);
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
        onThemeChange?.(newTheme);
    }, [onThemeChange]);

    React.useEffect(() => {
        const root = window.document.documentElement;
        root.classList.remove('light', 'dark');

        const resolved = theme === 'system'
            ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
            : theme;
        root.classList.add(resolved);
        // Native controls and scrollbars follow `color-scheme`, not the class.
        root.style.colorScheme = resolved;
    }, [theme]);

    React.useEffect(() => {
        if (theme !== 'system') return;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = (e: MediaQueryListEvent): void => {
            const root = window.document.documentElement;
            const resolved = e.matches ? 'dark' : 'light';
            root.classList.remove('light', 'dark');
            root.classList.add(resolved);
            root.style.colorScheme = resolved;
        };
        mq.addEventListener('change', handler);
        return (): void => mq.removeEventListener('change', handler);
    }, [theme]);

    return (
        <ThemeContext.Provider value={{ theme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme(): ThemeContextValue {
    const context = React.useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}

const ENGLISH_THEME_LABELS: ThemeMenuLabels = { trigger: 'Theme', light: 'Light', dark: 'Dark', system: 'System' };

/**
 * `ThemeMenu` bound to this module's ThemeProvider. Pass `labels` in the reader's language: the
 * English default is for a surface that has no other.
 */
export function ThemeSwitcher({ labels = ENGLISH_THEME_LABELS }: { labels?: ThemeMenuLabels }): React.JSX.Element {
    const { theme, setTheme } = useTheme();
    return <ThemeMenu theme={theme} onChange={setTheme} labels={labels} />;
}
