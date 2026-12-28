// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// QI-001 gate — library purity. Every conversation module reaches the outside world
// ONLY through the injection points (primitives, i18n, the ConversationFetcher registry).
// It imports no app code, no SDK *client*, and constructs no transport. (The
// package-wide public-isolation fitness test already bans @zarel-ai/* internal
// imports; this pins the conversation-specific, stronger invariant: not even the SDK.)

import { readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, test, expect } from 'vitest';
import { moduleNamed } from '../test-helpers.js';

const CONVERSATION_DIR = resolve(__dirname, '../../conversation');

function conversationFiles(): string[] {
    return readdirSync(CONVERSATION_DIR)
        .filter((e) => /\.(ts|tsx)$/.test(e))
        .map((e) => join(CONVERSATION_DIR, e));
}

function importSources(src: string): string[] {
    const out: string[] = [];
    const re = /(?:import|export)[^'"]*from\s*['"]([^'"]+)['"]/g;
    for (const m of src.matchAll(re)) out.push(moduleNamed(m[1]));
    return out;
}

describe('QI-001 — conversation module purity', () => {
    test('no SDK, no app code, no transport construction', () => {
        for (const file of conversationFiles()) {
            const src = readFileSync(file, 'utf8');
            const name = file.split('/').pop();
            // no SDK at all (the conversation module is self-contained; the host maps SDK → views)
            expect(src, `${name} must not import @zarel-ai/sdk`).not.toMatch(/['"]@zarel-ai\/sdk['"]/);
            // no app imports (dashboard alias / relative escape to apps)
            expect(src, `${name} must not import app code`).not.toMatch(/from\s*['"]@\//);
            // no transport construction inside the library
            expect(src, `${name} must not open a transport`).not.toMatch(/new\s+EventSource|new\s+WebSocket|createDashboardClient|ZarelClient/);
            expect(src, `${name} must not fetch directly`).not.toMatch(/(?:^|[^.\w])fetch\s*\(/);
        }
    });

    test('imports resolve only to injection points / siblings / react', () => {
        const allowed = (s: string): boolean =>
            s === 'react' ||
            s === 'react-dom' ||
            s.startsWith('./') ||
            s === '../lib/cn' ||
            // The library's ONE date renderer, pure over `Intl` (a type-only import besides),
            // so a deadline is formatted the way every other instant the library shows is.
            s === '../lib/format-value' ||
            // The library's ONE Markdown renderer (sanitized, lazily chunked), so an
            // assistant turn renders the way a markdown field does. It imports nothing but React
            // and the lazy chunk, so it brings no SDK type with it (pinned below).
            s === '../primitives/types/markdown-text' ||
            s === '../provider' ||
            // Time, read from the scheduler the host provides (a React context): no SDK, no
            // transport, no app code.
            s === '../scheduler' ||
            // The reader's language, read from the library's own preferences context (a
            // React context the host provides), so the services' labels are asked for again when it
            // changes. A context reader: no SDK, no transport, no app code.
            s === '../preferences/use-preferences' ||
            s.startsWith('../i18n/');
        for (const file of conversationFiles()) {
            const src = readFileSync(file, 'utf8');
            for (const source of importSources(src)) {
                expect(allowed(source), `${file.split('/').pop()} imports disallowed module: ${source}`).toBe(true);
            }
        }
    });

    test('the Markdown renderer the conversation reaches brings no SDK type with it', () => {
        // The gate above reads the conversation's OWN imports. These two modules are what its
        // one renderer import reaches, so they are held here too: a `./shared` import from either
        // would carry the field primitives' SDK types in unseen.
        const allowedHere: Record<string, ReadonlyArray<string>> = {
            'markdown-text.tsx': ['react', './markdown-preview'],
            'markdown-preview.tsx': ['react', 'react-markdown', 'rehype-sanitize', '../../lib/cn'],
        };
        for (const [name, allowedSources] of Object.entries(allowedHere)) {
            const src = readFileSync(resolve(__dirname, '../../primitives/types', name), 'utf8');
            // `from` imports, a side-effect `import '…'`, and the lazy `import('…')`.
            const sources = [
                ...importSources(src),
                ...[...src.matchAll(/import\s+['"]([^'"]+)['"]/g)].map((m) => moduleNamed(m[1])),
                ...[...src.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => moduleNamed(m[1])),
            ];
            for (const source of sources) {
                expect(allowedSources, `${name} imports ${source}`).toContain(source);
            }
        }
    });
});
