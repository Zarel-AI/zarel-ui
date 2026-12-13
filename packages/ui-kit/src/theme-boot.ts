// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The theme BEFORE first paint, and the one statement of where a theme is kept.
 *
 * `ThemeProvider` applies the theme in an effect, which runs after hydration, so a page painted
 * light first and turned dark only then for a visitor whose stored theme is dark. A host renders
 * {@link themeBootScript} as an inline `<script>` at the top of its document (with its CSP nonce):
 * it runs before the body paints and puts on `<html>` exactly what the provider will.
 *
 * Pure and React-free on purpose, in its own entry (`@zarel-ai/ui-kit/theme-boot`): a server
 * layout imports it, and the package root creates a React context at module scope, which a
 * Server Component cannot load.
 */

/** The three themes, once: the type, {@link isTheme} and the boot script are all read from it. */
export const THEMES = ['light', 'dark', 'system'] as const;

export type Theme = (typeof THEMES)[number];

/** Where a device keeps its theme choice. The provider and the boot script both read it here. */
export const THEME_STORAGE_KEY = 'zarel-theme';

/** Whether a value is one of the three themes: a device's storage can hold anything. */
export function isTheme(value: unknown): value is Theme {
    return (THEMES as readonly unknown[]).includes(value);
}

/**
 * The inline script that applies the theme before first paint. `saved` is a signed-in user's saved
 * preference, which wins over the device's choice as it does in the provider; `undefined` leaves the
 * device's choice, and a choice that is not a theme reads as `system`. `system` resolves through
 * `prefers-color-scheme`.
 *
 * Only a value {@link isTheme} admits is written into the script, so nothing a caller passes can
 * reach it as code. A storage that throws (a browser that refuses it) leaves the page to the
 * provider.
 */
export function themeBootScript(saved: Theme | undefined): string {
    const preferred = JSON.stringify(isTheme(saved) ? saved : null);
    const key = JSON.stringify(THEME_STORAGE_KEY);
    return '(function(){try{'
        + `var t=${preferred};`
        + `var ok=function(v){return ${JSON.stringify(THEMES)}.indexOf(v)>=0;};`
        + `if(!ok(t)){t=window.localStorage.getItem(${key});}`
        + 'if(!ok(t)){t="system";}'
        + 'var r=t==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):t;'
        + 'var e=document.documentElement;'
        + 'e.classList.remove("light","dark");e.classList.add(r);e.style.colorScheme=r;'
        + '}catch(_){}})();';
}
