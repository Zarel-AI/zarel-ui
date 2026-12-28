// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The one store of a tenant SPA's preferences — the Desk's and the Dashboard's (ADR-0147 D2).
 *
 * Theme, language and the collapsed sidebar live on the device, under one key per origin. Storage
 * can be absent, blocked or corrupt, and every one of those reads as "nothing persisted", never as
 * a throw: this runs during bootstrap, before any error boundary exists. The language read at
 * bootstrap is the same read the provider starts from.
 */
import type { JSX } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    PersistedPreferencesProvider,
    PREFERENCES_STORAGE_KEY,
    detectInitialLanguage,
    readStoredPreferences,
    usePreferenceSetters,
} from '../../preferences/persisted-preferences.js';
import { usePreferences } from '../../preferences/use-preferences.js';

function Probe(): JSX.Element {
    const { theme, language, sidebar_collapsed } = usePreferences();
    const { setTheme, setLanguage, setSidebarCollapsed } = usePreferenceSetters();
    return (
        <div>
            <span data-testid="state">{`${theme}|${language}|${String(sidebar_collapsed)}`}</span>
            <button onClick={() => setTheme('dark')}>dark</button>
            <button onClick={() => setTheme('light')}>light</button>
            <button onClick={() => setTheme('system')}>system</button>
            <button onClick={() => setLanguage('es')}>es</button>
            <button onClick={() => setSidebarCollapsed(true)}>collapse</button>
        </div>
    );
}

const stored = (): Record<string, unknown> => JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? '{}') as Record<string, unknown>;

beforeEach(() => {
    // Unstub first: the blocked-storage case replaces `localStorage` with an object that has no `clear`.
    vi.unstubAllGlobals();
    localStorage.clear();
    document.documentElement.classList.remove('light', 'dark');
});

describe('readStoredPreferences', () => {
    it('answers the defaults when nothing is persisted', () => {
        expect(readStoredPreferences()).toEqual({ theme: 'system', language: 'en', sidebar_collapsed: false });
    });

    it('answers what was persisted, field by field', () => {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ theme: 'dark', language: 'es', sidebar_collapsed: true }));
        expect(readStoredPreferences()).toEqual({ theme: 'dark', language: 'es', sidebar_collapsed: true });
    });

    it('drops a field it does not recognise to its default, and keeps the others', () => {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ theme: 'sepia', language: 'pt', sidebar_collapsed: 'yes' }));
        expect(readStoredPreferences()).toEqual({ theme: 'system', language: 'en', sidebar_collapsed: false });
    });

    it('reads corrupt JSON as nothing persisted', () => {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, '{not json');
        expect(readStoredPreferences()).toEqual({ theme: 'system', language: 'en', sidebar_collapsed: false });
    });

    // Found in review: `null` parses, and reading `.theme` off it threw at module load in both SPAs.
    it.each(['null', '5', '"dark"', '[]', 'true'])('reads valid JSON that is not an object (%s) as nothing persisted', (raw) => {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, raw);
        expect(readStoredPreferences()).toEqual({ theme: 'system', language: 'en', sidebar_collapsed: false });
    });

    it('reads blocked storage as nothing persisted', () => {
        vi.stubGlobal('localStorage', { getItem: (): never => { throw new Error('blocked'); } });
        expect(readStoredPreferences().language).toBe('en');
    });

    it('seeds the language from the browser when nothing is persisted', () => {
        vi.stubGlobal('navigator', { language: 'es-AR' });
        expect(detectInitialLanguage()).toBe('es');
        expect(readStoredPreferences().language).toBe('es');
    });
});

describe('<PersistedPreferencesProvider>', () => {
    it('starts from what readStoredPreferences answers, so the two cannot disagree', () => {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ language: 'es' }));
        const { getByTestId } = render(<PersistedPreferencesProvider><Probe /></PersistedPreferencesProvider>);
        expect(getByTestId('state').textContent).toBe('system|es|false');
    });

    it('applies the theme class on <html> and persists every choice', () => {
        const { getByText, getByTestId } = render(<PersistedPreferencesProvider><Probe /></PersistedPreferencesProvider>);
        act(() => { fireEvent.click(getByText('dark')); });
        expect(document.documentElement.classList.contains('dark')).toBe(true);
        act(() => { fireEvent.click(getByText('light')); });
        expect(document.documentElement.classList.contains('light')).toBe(true);
        expect(document.documentElement.classList.contains('dark')).toBe(false);
        act(() => { fireEvent.click(getByText('es')); });
        act(() => { fireEvent.click(getByText('collapse')); });
        expect(getByTestId('state').textContent).toBe('light|es|true');
        expect(stored()).toEqual({ theme: 'light', language: 'es', sidebar_collapsed: true });
    });

    it('follows the OS live while on system', () => {
        let dark = false;
        const listeners: Array<() => void> = [];
        vi.stubGlobal('matchMedia', (): MediaQueryList => ({
            get matches(): boolean { return dark; },
            addEventListener: (_: string, l: () => void): void => { listeners.push(l); },
            removeEventListener: (): void => undefined,
        }) as unknown as MediaQueryList);
        render(<PersistedPreferencesProvider><Probe /></PersistedPreferencesProvider>);
        expect(document.documentElement.classList.contains('light')).toBe(true);
        dark = true;
        act(() => { for (const l of listeners) l(); });
        expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    it('keeps working when storage refuses writes', () => {
        vi.stubGlobal('localStorage', {
            getItem: (): null => null,
            setItem: (): never => { throw new Error('quota'); },
        });
        const { getByText, getByTestId } = render(<PersistedPreferencesProvider><Probe /></PersistedPreferencesProvider>);
        act(() => { fireEvent.click(getByText('es')); });
        expect(getByTestId('state').textContent).toBe('system|es|false');
    });
});
