// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A tenant's accent (moved from the Desk, spec-052 QI-004): never applied unless it is a `#rrggbb`.

import { describe, it, expect, beforeEach } from 'vitest';
import { applyAccent, buildBrandingCss, isValidHex, BRANDING_STYLE_ID } from '../tokens/tenant-accent.js';

describe('isValidHex', () => {
    it('accepts a 6-digit hex', () => {
        expect(isValidHex('#7C3AED')).toBe(true);
        expect(isValidHex('#00b6b6')).toBe(true);
    });
    it('rejects non-hex / wrong length / nullish / injection', () => {
        for (const bad of ['red', '#FFF', '#1234567', '7C3AED', '#12 34 56', '#xyzxyz', '', null, undefined, 'rgb(0,0,0)', '#000;}'] as unknown[]) {
            expect(isValidHex(bad as string)).toBe(false);
        }
    });
});

describe('buildBrandingCss', () => {
    it('overrides --accent/--ring for both :root and .dark', () => {
        const css = buildBrandingCss('#7C3AED');
        expect(css).toContain(':root{');
        expect(css).toContain('.dark{');
        expect(css).toContain('--accent:');
        expect(css).toContain('--accent-foreground:');
        expect(css).toContain('--ring:');
        // No literal hex / no raw input leaks into the CSS (all converted to HSL triplets).
        expect(css).not.toContain('#7C3AED');
    });
});

describe('applyAccent (injection safety — QI-004)', () => {
    beforeEach(() => {
        document.getElementById(BRANDING_STYLE_ID)?.remove();
    });

    it('injects a <style> for a valid hex', () => {
        applyAccent('#7C3AED');
        const el = document.getElementById(BRANDING_STYLE_ID);
        expect(el).not.toBeNull();
        expect(el?.tagName).toBe('STYLE');
        expect(el?.textContent).toContain('--ring:');
    });

    it('does NOT inject for a malformed/malicious accent', () => {
        for (const bad of ['red', 'expression(alert(1))', '#000;}body{display:none', '', 'javascript:'] as string[]) {
            applyAccent(bad);
            expect(document.getElementById(BRANDING_STYLE_ID)).toBeNull();
        }
    });

    it('clears a previously-applied style when accent becomes invalid/absent', () => {
        applyAccent('#00B6B6');
        expect(document.getElementById(BRANDING_STYLE_ID)).not.toBeNull();
        applyAccent(null);
        expect(document.getElementById(BRANDING_STYLE_ID)).toBeNull();
    });
});
