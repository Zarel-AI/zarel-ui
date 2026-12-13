// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T013 / FR-005 / SC-003 — the library bundle must not declare or
// import any i18n runtime. Verifies package.json dependencies, and if a
// `dist/` exists, grep's it for forbidden module references.

import { readFileSync, existsSync, readdirSync, statSync } from 'fs';
import { resolve, join } from 'path';
import { describe, expect, test } from 'vitest';

const BANNED = [
    'next-intl',
    'react-i18next',
    'i18next',
    '@formatjs/intl',
    '@formatjs/intl-messageformat',
    'intl-messageformat',
    'formatjs',
] as const;

const PACKAGE_ROOT = resolve(__dirname, '..', '..', '..');

function readDeps(): { runtime: string[]; peer: string[] } {
    const pkg = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8'));
    return {
        runtime: Object.keys(pkg.dependencies ?? {}),
        peer: Object.keys(pkg.peerDependencies ?? {}),
    };
}

function walk(dir: string, out: string[]): void {
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        const s = statSync(full);
        if (s.isDirectory()) walk(full, out);
        else out.push(full);
    }
}

describe('bundle constraints (FR-005 / SC-003)', () => {
    test('package.json dependencies do not include any i18n runtime', () => {
        const { runtime, peer } = readDeps();
        const banned = BANNED.filter((b) => runtime.includes(b) || peer.includes(b));
        expect(banned).toEqual([]);
    });

    test('dist/ (if present) contains no references to banned i18n runtimes', () => {
        const distDir = join(PACKAGE_ROOT, 'dist');
        // A MISSING BUILD IS NOT A PASS. This used to return when `dist/` was absent, so
        // the one check that inspects the shipped bundle reported green precisely when
        // there was no bundle to inspect — and would have gone on reporting green if the
        // build silently stopped producing one. `build:all` runs before the suites, so an
        // absent `dist/` is a broken build, which is a thing to say out loud.
        expect(existsSync(distDir)).toBe(true);
        const files: string[] = [];
        walk(distDir, files);
        // Only check runtime JS chunks. Type-declaration files do not
        // contribute to the consumer's import graph (SC-003 scope).
        const offenders: string[] = [];
        for (const f of files) {
            if (!/\.(m?js|cjs)$/.test(f)) continue;
            const text = readFileSync(f, 'utf8');
            for (const b of BANNED) {
                if (text.includes(b)) {
                    offenders.push(`${f}: ${b}`);
                }
            }
        }
        expect(offenders).toEqual([]);
    });
});
