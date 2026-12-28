// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, vi, afterEach } from 'vitest';
import { decodeUrlState, type DefaultsForUrl } from '../../url-sync/url-sync.js';

const defaults: DefaultsForUrl = {
    filters: {},
    sort: [{ field: 'created_at', dir: 'desc' }],
    page: 1,
    pageSize: 20,
};

describe('decodeUrlState', () => {
    afterEach(() => vi.restoreAllMocks());

    it('empty search → defaults', () => {
        expect(decodeUrlState('', defaults)).toEqual(defaults);
    });

    it('parses filters JSON', () => {
        const search = `?filters=${encodeURIComponent(JSON.stringify({ priority: 'high' }))}`;
        expect(decodeUrlState(search, defaults).filters).toEqual({ priority: 'high' });
    });

    it('parses sort JSON', () => {
        const sort = [{ field: 'priority', dir: 'desc' as const }];
        const search = `?sort=${encodeURIComponent(JSON.stringify(sort))}`;
        expect(decodeUrlState(search, defaults).sort).toEqual(sort);
    });

    it('parses page + pageSize as plain strings', () => {
        const search = '?page=3&pageSize=50';
        const state = decodeUrlState(search, defaults);
        expect(state.page).toBe(3);
        expect(state.pageSize).toBe(50);
    });

    it('falls back to default + dev warn on unparseable filters JSON', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const state = decodeUrlState('?filters=%7Bnot_json', defaults);
        expect(state.filters).toEqual(defaults.filters);
        expect(warnSpy).toHaveBeenCalled();
    });

    it('clamps out-of-range page to 1', () => {
        const state = decodeUrlState('?page=-5', defaults);
        expect(state.page).toBe(1);
    });

    it('clamps out-of-range pageSize to [1, 200]', () => {
        const a = decodeUrlState('?pageSize=0', defaults);
        const b = decodeUrlState('?pageSize=500', defaults);
        expect(a.pageSize).toBe(1);
        expect(b.pageSize).toBe(200);
    });

    it('namespace prefix scopes parsing', () => {
        const search = `?tasks_filters=${encodeURIComponent(JSON.stringify({ priority: 'high' }))}&tasks_page=3`;
        const state = decodeUrlState(search, defaults, 'tasks');
        expect(state.filters).toEqual({ priority: 'high' });
        expect(state.page).toBe(3);
    });

    it('without namespace, namespaced URL keys are ignored', () => {
        const search = `?tasks_filters=${encodeURIComponent(JSON.stringify({ priority: 'high' }))}`;
        const state = decodeUrlState(search, defaults);
        expect(state.filters).toEqual(defaults.filters);
    });
});
