// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A tenant's accent, layered over a theme's tokens — the one implementation every tenant surface
 * applies it with (the Desk, the sign-in pages), so they read as the same tenant.
 *
 * Injection safety: even though the contract schema validates branding at write time, an accent is
 * re-validated before it is ever applied as a CSS value; a malformed one is simply dropped and the
 * neutral tokens stand.
 */

import { hexToHslTriplet, relativeLuminance, tint } from './hsl.js';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHex(value: string | null | undefined): value is string {
    return typeof value === 'string' && HEX_RE.test(value);
}

/** Foreground for text ON an accent surface: light text on a dark accent, dark
 *  text on a light accent — keeps on-accent text legible for any tenant color. */
function accentForeground(accentTriplet: string): string {
    return relativeLuminance(accentTriplet) < 0.4 ? '0 0% 100%' : '0 0% 9%';
}

/**
 * Build the CSS that layers a tenant accent over the theme's tokens, for
 * BOTH light (`:root`) and dark (`.dark`). Page background/foreground are left
 * untouched (global contrast unaffected); we override only the accent surface
 * (a tint, matching the existing token semantics) and the focus ring (the full
 * brand color — the visible brand pop). Caller MUST pass a hex that already
 * passed `isValidHex`.
 */
export function buildBrandingCss(accentHex: string): string {
    const lightAccent = tint(accentHex, { l: 92, s: 70 });
    const darkAccent = tint(accentHex, { l: 20, s: 45 });
    const lightRing = tint(accentHex, { l: 40 });
    const darkRing = hexToHslTriplet(accentHex);
    return (
        `:root{--accent:${lightAccent};--accent-foreground:${accentForeground(lightAccent)};--ring:${lightRing};}` +
        `.dark{--accent:${darkAccent};--accent-foreground:${accentForeground(darkAccent)};--ring:${darkRing};}`
    );
}

export const BRANDING_STYLE_ID = 'zarel-tenant-accent';

/** Apply (or clear) the accent <style> in <head>. Idempotent; only injects when
 *  the accent is a valid hex (QI-004). */
export function applyAccent(accentColor: string | null | undefined): void {
    if (typeof document === 'undefined') return;
    const existing = document.getElementById(BRANDING_STYLE_ID);
    if (!isValidHex(accentColor)) {
        existing?.remove();
        return;
    }
    const css = buildBrandingCss(accentColor);
    const el = existing ?? document.createElement('style');
    el.id = BRANDING_STYLE_ID;
    el.textContent = css;
    if (!existing) document.head.appendChild(el);
}
