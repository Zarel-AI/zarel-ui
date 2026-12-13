// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, it, expect } from 'vitest';

// FR-F07: source MUST NOT use dangerouslySetInnerHTML.

const SRC_ROOT = resolve(__dirname, '../..');
const TESTS_DIR_NAME = '__tests__';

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

describe('no dangerouslySetInnerHTML in src (FR-F07)', () => {
    it('source files do not use dangerouslySetInnerHTML', () => {
        const files: string[] = [];
        walk(SRC_ROOT, files);
        const hits: string[] = [];
        for (const file of files) {
            const content = stripComments(readFileSync(file, 'utf8'));
            if (content.includes('dangerouslySetInnerHTML')) {
                hits.push(file);
            }
        }
        expect(hits).toEqual([]);
    });
});
