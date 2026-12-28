// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, test } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { useState } from 'react';
import { PreferencesProvider } from '../../preferences/preferences-provider.js';
import { usePreferences } from '../../preferences/use-preferences.js';
import { defaultPreferences, type UserPreferences } from '../../preferences/preferences-context.js';

function PrefsDisplay(): React.JSX.Element {
    const prefs = usePreferences();
    return (
        <div>
            <span data-testid="theme">{prefs.theme}</span>
            <span data-testid="language">{prefs.language}</span>
            <span data-testid="sidebar">{String(prefs.sidebar_collapsed)}</span>
        </div>
    );
}

describe('usePreferences', () => {
    test('returns defaultPreferences outside any provider', () => {
        render(<PrefsDisplay />);
        expect(screen.getByTestId('theme').textContent).toBe(defaultPreferences.theme);
        expect(screen.getByTestId('language').textContent).toBe(defaultPreferences.language);
        expect(screen.getByTestId('sidebar').textContent).toBe(String(defaultPreferences.sidebar_collapsed));
    });

    test('returns provided value inside PreferencesProvider', () => {
        const prefs: UserPreferences = { theme: 'dark', language: 'es', sidebar_collapsed: true };
        render(
            <PreferencesProvider value={prefs}>
                <PrefsDisplay />
            </PreferencesProvider>,
        );
        expect(screen.getByTestId('theme').textContent).toBe('dark');
        expect(screen.getByTestId('language').textContent).toBe('es');
        expect(screen.getByTestId('sidebar').textContent).toBe('true');
    });

    test('re-renders consumers when provider value changes', () => {
        function Wrapper(): React.JSX.Element {
            const [prefs, setPrefs] = useState<UserPreferences>({
                theme: 'light',
                language: 'en',
                sidebar_collapsed: false,
            });
            return (
                <>
                    <button
                        data-testid="toggle"
                        onClick={() => setPrefs(p => ({ ...p, theme: 'dark' }))}
                    >
                        toggle
                    </button>
                    <PreferencesProvider value={prefs}>
                        <PrefsDisplay />
                    </PreferencesProvider>
                </>
            );
        }

        render(<Wrapper />);
        expect(screen.getByTestId('theme').textContent).toBe('light');

        act(() => { screen.getByTestId('toggle').click(); });

        expect(screen.getByTestId('theme').textContent).toBe('dark');
    });
});
