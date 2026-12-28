// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * What the viewer hands xyflow: links that follow the left-to-right layout, and no label that only
 * repeats the two nodes a link joins.
 */
import { describe, it, expect } from 'vitest';
import { Position } from '@xyflow/react';
import { viewerEdges, viewerNodes } from '../../graph/state-machine-viewer.js';

describe('viewerNodes', () => {
    it('leaves each node on its right and enters it on its left, as the layout runs', () => {
        const nodes = viewerNodes([{ name: 'a', i18n: { es: { label: 'A' } } }], { nodes: { a: { x: 1, y: 2 } } }, 'es');
        expect(nodes).toHaveLength(1);
        expect(nodes[0]).toMatchObject({ id: 'a', position: { x: 1, y: 2 }, sourcePosition: Position.Right, targetPosition: Position.Left, data: { label: 'A' } });
    });
});

describe('viewerEdges', () => {
    it('labels a link only with the words its transition declares, in the reader\'s locale', () => {
        const links = viewerEdges([
            { id: 'plain', from: 'a', to: 'b' },
            { id: 'empty', from: 'a', to: 'c', i18n: {} },
            { id: 'worded', from: 'b', to: 'c', i18n: { en: { label: 'Ship' }, es: { label: 'Enviar' } } },
        ], 'es');
        expect(links.map((e) => e.label)).toEqual([undefined, undefined, 'Enviar']);
        expect('label' in links[0]!).toBe(false);
    });
});
