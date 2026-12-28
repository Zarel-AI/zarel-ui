// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { hexToHslTriplet, tint } from '../tokens/hsl.js';

/** Unit vectors for the hex→HSL conversion + tint transform used by the token
 * generator (B7.1). Triplets are shadcn's `H S% L%` format. */
describe('hsl (B7.1 token codegen util)', () => {
    it('converts brand hexes to HSL triplets', () => {
        expect(hexToHslTriplet('#00B6B6')).toBe('180 100% 36%'); // teal
        expect(hexToHslTriplet('#FFFFFF')).toBe('0 0% 100%'); // surface
        expect(hexToHslTriplet('#0A1414')).toBe('180 33% 6%'); // ink
        expect(hexToHslTriplet('#E5484D')).toBe('358 75% 59%'); // danger
    });

    it('is case- and #-tolerant', () => {
        expect(hexToHslTriplet('00b6b6')).toBe('180 100% 36%');
    });

    it('tint() overrides lightness (and optionally saturation), keeping hue', () => {
        expect(tint('#00B6B6', { l: 92 })).toBe('180 100% 92%');
        expect(tint('#00B6B6', { l: 92, s: 70 })).toBe('180 70% 92%');
    });
});
