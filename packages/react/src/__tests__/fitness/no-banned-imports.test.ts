// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, it, expect } from 'vitest';

// FR-F05: source MUST NOT import from runtime/packages/* (use @zarel-ai/sdk public exports).
// FR-F06: source MUST be client-only — MUST NOT import Node-only built-ins.

const SRC_ROOT = resolve(__dirname, '../..');
const TESTS_DIR_NAME = '__tests__';

const NODE_ONLY_MODULES = [
    'fs',
    'path',
    'child_process',
    'os',
    'net',
    'http',
    'https',
    'crypto',
    'stream',
    'zlib',
    'cluster',
    'worker_threads',
    'dns',
    'tls',
];

function walk(dir: string, files: string[]): void {
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        const stat = statSync(full);
        if (stat.isDirectory()) {
            if (entry === TESTS_DIR_NAME) continue;
            walk(full, files);
        } else if (stat.isFile() && (full.endsWith('.ts') || full.endsWith('.tsx'))) {
            files.push(full);
        }
    }
}

/** A file's code with comments removed; strings are kept whole, so a `//` or `/*` inside one starts nothing. */
function stripComments(content: string): string {
    return content.replace(
        /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
        (_match, kept: string | undefined) => kept ?? ' ',
    );
}

/**
 * Every module specifier the file names, by every statement that can name one:
 *  - `import x from 'p'`, `import 'p'` (a side-effect import has no `from`, and a pattern that
 *    requires one pairs it with the NEXT import's path and never reads this one),
 *  - `export … from 'p'`,
 *  - dynamic `import('p')`, and `require('p')`.
 */
function findImportPaths(content: string): string[] {
    const code = stripComments(content);
    const paths: string[] = [];
    const patterns = [
        /\bimport\s+(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/g,
        /\bexport\s+[^'";]*?\sfrom\s+['"]([^'"]+)['"]/g,
        /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
        /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    ];
    for (const pattern of patterns) {
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(code)) !== null) {
            paths.push(match[1]!);
        }
    }
    return paths;
}

/** `node:fs`, `fs` and `fs/promises` are all the built-in `fs`; `path-browserify` is not `path`. */
function isNodeOnly(specifier: string): boolean {
    if (specifier.startsWith('node:')) return true;
    return NODE_ONLY_MODULES.includes(specifier.split('/')[0]!);
}

describe('banned imports fitness (FR-F05, FR-F06)', () => {
    const files: string[] = [];
    walk(SRC_ROOT, files);

    it('no source file imports from runtime/packages/*', () => {
        const hits: { file: string; path: string }[] = [];
        for (const file of files) {
            const content = readFileSync(file, 'utf8');
            for (const path of findImportPaths(content)) {
                if (path.includes('runtime/packages/')) {
                    hits.push({ file, path });
                }
            }
        }
        expect(hits).toEqual([]);
    });

    it('no source file imports a Node-only built-in', () => {
        const hits: { file: string; path: string }[] = [];
        for (const file of files) {
            const content = readFileSync(file, 'utf8');
            for (const path of findImportPaths(content)) {
                if (isNodeOnly(path)) {
                    hits.push({ file, path });
                }
            }
        }
        expect(hits).toEqual([]);
    });
});
