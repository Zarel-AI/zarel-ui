// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Pure hex → HSL conversion + tint transform, for a theme's token generator.
 * shadcn consumes `hsl(var(--x))`, so token values are `H S% L%` triplets.
 * No dependencies; framework-neutral.
 */

export interface Hsl {
    readonly h: number;
    readonly s: number;
    readonly l: number;
}

/** Parse `#RRGGBB` / `RRGGBB` (case-insensitive) → HSL with s/l as 0..100 percentages. */
export function hexToHsl(hex: string): Hsl {
    const clean = hex.replace(/^#/, '').toLowerCase();
    if (!/^[0-9a-f]{6}$/.test(clean)) {
        throw new Error(`invalid hex color: ${hex}`);
    }
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (delta !== 0) {
        s = delta / (1 - Math.abs(2 * l - 1));
        if (max === r) {
            h = ((g - b) / delta) % 6;
        } else if (max === g) {
            h = (b - r) / delta + 2;
        } else {
            h = (r - g) / delta + 4;
        }
        h *= 60;
        if (h < 0) h += 360;
    }
    return { h, s: s * 100, l: l * 100 };
}

function format({ h, s, l }: Hsl): string {
    return `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;
}

/** `H S% L%` triplet for a hex color. */
export function hexToHslTriplet(hex: string): string {
    return format(hexToHsl(hex));
}

/** Same hue as `hex`, with lightness (and optionally saturation) overridden —
 * for derived tints (e.g. a pale teal hover accent). Returns a triplet. */
export function tint(hex: string, opts: { l?: number; s?: number }): string {
    const base = hexToHsl(hex);
    return format({ h: base.h, s: opts.s ?? base.s, l: opts.l ?? base.l });
}

/** Parse an `H S% L%` triplet back to {h,s,l} (numbers). */
function parseTriplet(triplet: string): Hsl {
    const m = triplet.trim().match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
    if (!m) throw new Error(`invalid HSL triplet: ${triplet}`);
    return { h: Number(m[1]), s: Number(m[2]), l: Number(m[3]) };
}

function hslToRgb({ h, s, l }: Hsl): [number, number, number] {
    const sN = s / 100;
    const lN = l / 100;
    const c = (1 - Math.abs(2 * lN - 1)) * sN;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const mAdj = lN - c / 2;
    let r = 0;
    let g = 0;
    let b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [(r + mAdj) * 255, (g + mAdj) * 255, (b + mAdj) * 255];
}

/** WCAG relative luminance (0..1) of an `H S% L%` triplet. */
export function relativeLuminance(triplet: string): number {
    const [r, g, b] = hslToRgb(parseTriplet(triplet)).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two `H S% L%` triplets (1..21). */
export function contrastRatio(a: string, b: string): number {
    const la = relativeLuminance(a);
    const lb = relativeLuminance(b);
    const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
    return (hi + 0.05) / (lo + 0.05);
}
