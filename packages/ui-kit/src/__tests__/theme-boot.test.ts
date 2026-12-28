// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { runInThisContext } from 'node:vm';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { themeBootScript, THEME_STORAGE_KEY, type Theme } from '../theme-boot.js';

// The boot script runs before first paint and must put on <html> exactly what
// ThemeProvider's effect puts there after hydration: the class and `color-scheme`, from the
// signed-in user's saved theme, else the device's stored one, `system` resolved by the OS.

function osPrefersDark(dark: boolean): void {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: dark && query === '(prefers-color-scheme: dark)',
        media: query,
        addEventListener: (): void => {},
        removeEventListener: (): void => {},
    }));
}

/** Run the script the way a browser runs an inline one: as source text. */
function boot(saved: Theme | undefined): void {
    runInThisContext(themeBootScript(saved));
}

function painted(): { classes: string[]; colorScheme: string } {
    const root = document.documentElement;
    return { classes: ['light', 'dark'].filter((c) => root.classList.contains(c)), colorScheme: root.style.colorScheme };
}

describe('themeBootScript', () => {
    beforeEach(() => {
        localStorage.clear();
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.style.colorScheme = '';
        osPrefersDark(false);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        localStorage.clear();
    });

    it('paints a stored dark theme dark, before anything else runs', () => {
        localStorage.setItem(THEME_STORAGE_KEY, 'dark');
        boot(undefined);
        expect(painted()).toEqual({ classes: ['dark'], colorScheme: 'dark' });
    });

    it('resolves `system` through prefers-color-scheme', () => {
        localStorage.setItem(THEME_STORAGE_KEY, 'system');
        osPrefersDark(true);
        boot(undefined);
        expect(painted()).toEqual({ classes: ['dark'], colorScheme: 'dark' });
    });

    it('reads nothing stored, or a stored value that is not a theme, as system', () => {
        for (const stored of [null, 'Dark', 'high contrast']) {
            localStorage.clear();
            if (stored !== null) localStorage.setItem(THEME_STORAGE_KEY, stored);
            osPrefersDark(true);
            boot(undefined);
            expect(painted()).toEqual({ classes: ['dark'], colorScheme: 'dark' });
        }
    });

    it('lets a saved preference win over the stored choice, and replaces a class already there', () => {
        localStorage.setItem(THEME_STORAGE_KEY, 'dark');
        document.documentElement.classList.add('dark');
        boot('light');
        expect(painted()).toEqual({ classes: ['light'], colorScheme: 'light' });
    });

    it('writes no value but a theme into the script', () => {
        const hostile = '"];alert(1);//' as unknown as Theme;
        expect(themeBootScript(hostile)).toBe(themeBootScript(undefined));
        expect(themeBootScript(hostile)).not.toContain('alert');
    });

    it('a storage that throws leaves the page to the provider, and throws nothing', () => {
        vi.stubGlobal('localStorage', { getItem: (): never => { throw new Error('denied'); } });
        expect(() => boot(undefined)).not.toThrow();
        expect(painted().classes).toEqual([]);
    });
});
