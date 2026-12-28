// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

// The package publishes its stylesheet (`@zarel-ai/react/styles.css`), and what it holds is a
// property of the product: the graphs render the same whether a host imports it before or after
// Tailwind. xyflow 13 writes its rules in `@layer xyflow`; a layer's rank is the place it is first
// NAMED, so unless this sheet names Tailwind's order itself, and files xyflow's rules inside one of
// those layers, the sheet imported first gives xyflow the lowest rank and Tailwind's reset removes
// the nodes' padding and border. Read from the built sheet, the one a host receives.

const ROOT = resolve(__dirname, '../../..');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    exports: Record<string, unknown>;
};

/** The layers named at the top level of the sheet, in the order they are first named. */
function topLevelLayerOrder(css: string): string[] {
    const order: string[] = [];
    let depth = 0;
    let statement = '';
    for (const ch of css) {
        if (ch === '{') {
            if (depth === 0) {
                const m = /^@layer\s+([\w-]+)\s*$/.exec(statement.trim());
                if (m?.[1] !== undefined && !order.includes(m[1])) order.push(m[1]);
            }
            depth += 1;
            if (depth === 1) statement = '';
        } else if (ch === '}') {
            depth -= 1;
            statement = '';
        } else if (depth === 0) {
            if (ch === ';') {
                const m = /^@layer\s+([\w\s,-]+)$/.exec(statement.trim());
                for (const name of m?.[1]?.split(',') ?? []) {
                    const n = name.trim();
                    if (n !== '' && !order.includes(n)) order.push(n);
                }
                statement = '';
            } else {
                statement += ch;
            }
        }
    }
    return order;
}

describe('the published stylesheet', () => {
    const target = pkg.exports['./styles.css'];

    it('is an export of the package, and the file it names is built', () => {
        expect(typeof target).toBe('string');
        expect(existsSync(resolve(ROOT, target as string))).toBe(true);
    });

    it('names Tailwind\'s layer order itself and keeps xyflow out of a layer of its own at the top', () => {
        const css = readFileSync(resolve(ROOT, target as string), 'utf8');
        const order = topLevelLayerOrder(css);
        expect(order.slice(0, 4)).toEqual(['theme', 'base', 'components', 'utilities']);
        expect(order).not.toContain('xyflow');
        // …and xyflow's rules are still in the sheet, inside `components`.
        expect(css).toMatch(/@layer components\{[\s\S]*@layer xyflow\{[\s\S]*\.react-flow__node/);
    });
});
