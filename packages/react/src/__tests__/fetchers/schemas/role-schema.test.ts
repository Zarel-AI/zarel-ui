// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T015 — role schema fixture-parse + boundary cases.
 */
import { describe, expect, it } from 'vitest';
import { parseWith, isOk, isErr } from '../../../fetchers/schemas/index.js';
import { roleListSchema, roleDetailSchema, roleSchema } from '../../../fetchers/schemas/role-schema.js';
import rolesList from '../../../fetchers/__fixtures__/roles-list.json';
import rolesDetail from '../../../fetchers/__fixtures__/roles-detail.json';

describe('role schema — captured fixtures', () => {
    it('parses the list fixture', () => {
        const r = parseWith(roleListSchema, rolesList, 'roles', 'list');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) {
            expect(r.value).toHaveLength(rolesList.length);
            // Roles without an i18n key get defaulted to {} per FR-003.
            const platformAdmin = r.value.find((x) => x.name === 'platform_admin');
            expect(platformAdmin?.i18n).toEqual({});
        }
    });

    it('parses the detail fixture and keeps extra unknown fields per FR-005', () => {
        const r = parseWith(roleDetailSchema, rolesDetail, 'roles', 'detail');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) {
            // .passthrough() preserves extras.
            expect((r.value as Record<string, unknown>).extra_unknown_field).toBe(
                'passes through per FR-005',
            );
        }
    });
});

describe('role schema — boundary cases', () => {
    it('defaults missing i18n to {}', () => {
        const r = parseWith(roleSchema, { name: 'x' }, 'roles', 'detail');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) expect(r.value.i18n).toEqual({});
    });

    it('defaults empty list', () => {
        const r = parseWith(roleListSchema, undefined, 'roles', 'list');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) expect(r.value).toEqual([]);
    });

    it('rejects missing name with a ParseError pointing at .name', () => {
        const r = parseWith(roleSchema, { i18n: {} }, 'roles', 'detail');
        expect(isErr(r)).toBe(true);
        if (isErr(r)) {
            expect(r.error.issues[0].path).toEqual(['name']);
        }
    });
});
