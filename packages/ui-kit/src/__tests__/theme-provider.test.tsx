// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../components/theme-switcher.js';

// The website hands this provider a theme only when a signed-in user has one saved. With
// none, the choice stored on this device must stand: a default passed in its place overwrote every
// anonymous visitor's choice on each full load.

const STORAGE_KEY = 'zarel-theme';

function ThemeProbe(): JSX.Element {
    const { theme, setTheme } = useTheme();
    return (
        <div>
            <span data-testid="theme">{theme}</span>
            <button onClick={() => setTheme('light')}>set-light</button>
            <button onClick={() => setTheme('dark')}>set-dark</button>
        </div>
    );
}

/** The theme classes on <html>, and the `color-scheme` that has to agree with them. */
function htmlClasses(): string[] {
    const root = document.documentElement;
    expect(root.style.colorScheme).toBe(['light', 'dark'].find((c) => root.classList.contains(c)) ?? '');
    return ['light', 'dark'].filter((c) => root.classList.contains(c));
}

describe('ThemeProvider', () => {
    beforeEach(() => {
        localStorage.clear();
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.style.colorScheme = '';
        // jsdom has no matchMedia. A light OS, so a provider that fell back to 'system' fails on the
        // class it applies rather than on a missing API.
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: false,
            media: query,
            addEventListener: (): void => {},
            removeEventListener: (): void => {},
        }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        localStorage.clear();
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.style.colorScheme = '';
    });

    it('keeps a stored choice when no saved preference is given', () => {
        localStorage.setItem(STORAGE_KEY, 'dark');
        const { getByTestId } = render(
            <ThemeProvider>
                <ThemeProbe />
            </ThemeProvider>,
        );
        expect(getByTestId('theme').textContent).toBe('dark');
        expect(htmlClasses()).toEqual(['dark']);
        expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
    });

    it('reads a stored value that is not a theme as system', () => {
        for (const stored of ['high contrast', 'Dark', '']) {
            localStorage.setItem(STORAGE_KEY, stored);
            const { getByTestId, unmount } = render(
                <ThemeProvider>
                    <ThemeProbe />
                </ThemeProvider>,
            );
            expect(getByTestId('theme').textContent).toBe('system');
            expect(htmlClasses()).toEqual(['light']);
            unmount();
        }
    });

    it('lets a saved preference override the stored choice, and stores it', () => {
        localStorage.setItem(STORAGE_KEY, 'dark');
        render(
            <ThemeProvider initialTheme="light">
                <ThemeProbe />
            </ThemeProvider>,
        );
        expect(htmlClasses()).toEqual(['light']);
        expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
    });

    it('applies and stores a change, and reports it', () => {
        localStorage.setItem(STORAGE_KEY, 'light');
        const onThemeChange = vi.fn();
        const { getByText } = render(
            <ThemeProvider onThemeChange={onThemeChange}>
                <ThemeProbe />
            </ThemeProvider>,
        );
        expect(htmlClasses()).toEqual(['light']);
        act(() => { fireEvent.click(getByText('set-dark')); });
        expect(htmlClasses()).toEqual(['dark']);
        expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
        expect(onThemeChange).toHaveBeenCalledWith('dark');
    });
});
