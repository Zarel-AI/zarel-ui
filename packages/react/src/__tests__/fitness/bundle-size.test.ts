// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { existsSync, statSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, it, expect } from 'vitest';

// Bundle-size fitness test — Spec 017 (M6 cap) extended by Spec 044
// (US1-US3 contract resource components) which adds 12 new public
// components + their providers, hooks, and the @tanstack/react-virtual
// virtualization machinery for PolicyMatrix.
//
// Asserts the gzipped bundle of the largest output chunk stays at or below
// the Spec-044 cap of 170 KB gz. The cap will be re-tightened in a future
// spec once route-level code-splitting is introduced (StateMachineViewer +
// PolicyMatrix are both lazy-loadable candidates).
//
// Strategy: scan dist/* for .js files (Vite emits chunked filenames after
// the first build) and assert the LARGEST chunk's gz size is within cap.

const DIST_DIR = resolve(__dirname, '../../../dist');
const GZ_CAP_BYTES = 170 * 1024; // 170 KB gz per Spec 044 (was 90 KB at M6)

function listJsChunks(): string[] {
    if (!existsSync(DIST_DIR)) return [];
    return readdirSync(DIST_DIR)
        .filter((name) => name.endsWith('.js'))
        .map((name) => resolve(DIST_DIR, name));
}

function gzippedSize(path: string): number {
    const raw = readFileSync(path);
    return gzipSync(raw).length;
}

// Decided HERE, as the file loads, because that is the only moment a suite can be
// skipped. Inside the test body the same check produced a `return`, and a body that
// returns is a body that PASSED — so an unbuilt package reported the size cap as
// holding. `dist/` is on disk or it is not, so no async probe is needed.
const chunks = listJsChunks();
const suite = chunks.length === 0 ? describe.skip : describe;

// The REASON travels with the skip rather than in a console line above it: the runner prints
// the suite name in its summary, where a reader is already looking, and a warning printed at
// module load has scrolled past by the time the summary appears.
suite(chunks.length === 0
    ? 'bundle-size fitness — SKIPPED: no dist/*.js on disk (run the package build first)'
    : 'bundle-size fitness (Spec 044, cap 170 KB gz)', () => {
    it('largest dist chunk gz size is at or below 174,080 bytes', () => {
        const sizes = chunks.map((p) => ({ path: p, raw: statSync(p).size, gz: gzippedSize(p) }));
        const largest = sizes.reduce((a, b) => (a.gz > b.gz ? a : b));
        if (largest.gz > GZ_CAP_BYTES) {
            const summary = sizes.map((s) => `  ${s.path.split('/').pop()}: ${s.raw}B raw / ${s.gz}B gz`).join('\n');
            throw new Error(
                `Bundle gz size ${largest.gz} bytes exceeds Spec 044 cap of ${GZ_CAP_BYTES} bytes (170 KB).\n\nAll chunks:\n${summary}`,
            );
        }
        expect(largest.gz).toBeLessThanOrEqual(GZ_CAP_BYTES);
    });
});
