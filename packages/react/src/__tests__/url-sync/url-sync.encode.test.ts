// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import { encodeUrlState, type DefaultsForUrl } from '../../url-sync/url-sync.js';

const defaults: DefaultsForUrl = {
    filters: {},
    sort: [{ field: 'created_at', dir: 'desc' }],
    page: 1,
    pageSize: 20,
};

describe('encodeUrlState', () => {
    it('emits no params when state matches defaults', () => {
        const out = encodeUrlState(
            { filters: {}, sort: [{ field: 'created_at', dir: 'desc' }], page: 1, pageSize: 20 },
            defaults,
            new URLSearchParams(),
        );
        expect(out.toString()).toBe('');
    });

    it('JSON-encodes non-default filters', () => {
        const out = encodeUrlState(
            { filters: { priority: 'high' }, sort: defaults.sort, page: 1, pageSize: 20 },
            defaults,
            new URLSearchParams(),
        );
        expect(out.get('filters')).toBe(JSON.stringify({ priority: 'high' }));
    });

    it('JSON-encodes non-default sort', () => {
        const sort = [{ field: 'priority', dir: 'desc' as const }, { field: 'created_at', dir: 'asc' as const }];
        const out = encodeUrlState(
            { filters: {}, sort, page: 1, pageSize: 20 },
            defaults,
            new URLSearchParams(),
        );
        expect(out.get('sort')).toBe(JSON.stringify(sort));
    });

    it('encodes page > 1 as plain string', () => {
        const out = encodeUrlState(
            { filters: {}, sort: defaults.sort, page: 3, pageSize: 20 },
            defaults,
            new URLSearchParams(),
        );
        expect(out.get('page')).toBe('3');
    });

    it('encodes pageSize when different from default', () => {
        const out = encodeUrlState(
            { filters: {}, sort: defaults.sort, page: 1, pageSize: 50 },
            defaults,
            new URLSearchParams(),
        );
        expect(out.get('pageSize')).toBe('50');
    });

    it('namespace prefix prepends to keys', () => {
        const out = encodeUrlState(
            { filters: { priority: 'high' }, sort: defaults.sort, page: 2, pageSize: 50 },
            defaults,
            new URLSearchParams(),
            'tasks',
        );
        expect(out.get('tasks_filters')).toBe(JSON.stringify({ priority: 'high' }));
        expect(out.get('tasks_page')).toBe('2');
        expect(out.get('tasks_pageSize')).toBe('50');
    });

    it('preserves pre-existing non-table params from base', () => {
        const base = new URLSearchParams('foo=1&bar=2');
        const out = encodeUrlState(
            { filters: { priority: 'high' }, sort: defaults.sort, page: 1, pageSize: 20 },
            defaults,
            base,
        );
        expect(out.get('foo')).toBe('1');
        expect(out.get('bar')).toBe('2');
        expect(out.get('filters')).toBe(JSON.stringify({ priority: 'high' }));
    });

    it('removes prior table params when state returns to defaults', () => {
        const base = new URLSearchParams(`filters=${encodeURIComponent(JSON.stringify({ priority: 'high' }))}&page=3`);
        const out = encodeUrlState(
            { filters: {}, sort: defaults.sort, page: 1, pageSize: 20 },
            defaults,
            base,
        );
        expect(out.get('filters')).toBeNull();
        expect(out.get('page')).toBeNull();
    });
});
