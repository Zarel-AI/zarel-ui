// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { contrastRatio } from '../tokens/hsl.js';
import { zarelPreset } from '../tailwind-preset.js';

/**
 * The neutral theme fills the kit's contract, all of it and nothing else, and every pair a
 * component draws text or a focus ring with meets the thresholds the Zarel brand is held to.
 */

// A CONST, not a literal inside `new URL(...)`: Vite rewrites a literal into an asset URL under
// vitest, and `fileURLToPath` refuses what comes back.
const THEME = '../themes/neutral.css';
const css = readFileSync(fileURLToPath(new URL(THEME, import.meta.url)), 'utf8');

/** The variables one block declares, by name. */
function block(selector: string): Record<string, string> {
    const body = new RegExp(`(?:^|\\n)${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
    if (body === undefined) throw new Error(`the theme has no \`${selector}\` block`);
    return Object.fromEntries([...body.matchAll(/(--[a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

/**
 * The contract, derived from its consumer: every variable the preset's colours read, and the
 * `--radius` its border radii read. A theme that misses one leaves a utility class resolving to
 * nothing; one it adds is a name no class reads.
 */
function contract(): { colours: string[]; radius: string } {
    const colours = JSON.stringify(zarelPreset.theme?.extend?.colors ?? {});
    const names = [...new Set([...colours.matchAll(/var\((--[a-z-]+)\)/g)].map((m) => m[1]))];
    return { colours: names.sort(), radius: '--radius' };
}

const light = block(':root');
const dark = block('.dark');

describe('the neutral theme fills the contract', () => {
    it('control: the contract derives from the preset, and the reader finds both blocks', () => {
        expect(contract().colours.length).toBeGreaterThan(15);
        expect(contract().colours).toContain('--primary');
        expect(Object.keys(light).length).toBeGreaterThan(15);
        expect(Object.keys(dark).length).toBeGreaterThan(15);
    });

    it('light declares every colour and the radius, and nothing else', () => {
        const { colours, radius } = contract();
        expect(Object.keys(light).sort()).toEqual([...colours, radius].sort());
    });

    it('dark declares every colour, and nothing else', () => {
        expect(Object.keys(dark).sort()).toEqual(contract().colours);
    });

    it('declares no face, so each role falls back to the system stack', () => {
        expect(css).not.toMatch(/--font-[a-z]+\s*:/);
    });
});

interface Pair { readonly fg: string; readonly bg: string; readonly min: number }

/** The same roles and thresholds `@zarel-ai/design-system`'s contrast test holds the brand to. */
const PAIRS: readonly Pair[] = [
    { fg: '--foreground', bg: '--background', min: 4.5 },
    { fg: '--card-foreground', bg: '--card', min: 4.5 },
    { fg: '--popover-foreground', bg: '--popover', min: 4.5 },
    { fg: '--secondary-foreground', bg: '--secondary', min: 4.5 },
    { fg: '--muted-foreground', bg: '--muted', min: 4.5 },
    { fg: '--primary-foreground', bg: '--primary', min: 3 },
    { fg: '--destructive-foreground', bg: '--destructive', min: 3 },
    { fg: '--accent-foreground', bg: '--accent', min: 3 },
    { fg: '--ring', bg: '--background', min: 3 },
];

describe('the neutral theme meets AA', () => {
    for (const [name, theme] of [['light', light], ['dark', dark]] as const) {
        for (const p of PAIRS) {
            it(`${name}: ${p.fg} on ${p.bg} >= ${p.min}:1`, () => {
                const ratio = contrastRatio(theme[p.fg], theme[p.bg]);
                expect(ratio, `${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(p.min);
            });
        }
    }
});
