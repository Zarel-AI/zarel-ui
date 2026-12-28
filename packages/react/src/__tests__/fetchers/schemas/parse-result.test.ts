// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T007 — parse-result helper unit tests.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
    parseWith,
    isParseError,
    isOk,
    isErr,
} from '../../../fetchers/schemas/index.js';

describe('parseWith', () => {
    const schema = z.object({ name: z.string(), count: z.number().optional() });

    it('returns Ok with parsed value on success', () => {
        const r = parseWith(schema, { name: 'x' }, 'flows', 'list');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) expect(r.value).toEqual({ name: 'x' });
    });

    it('returns Err with a stable ParseError on failure', () => {
        const r = parseWith(schema, { count: 1 }, 'flows', 'list');
        expect(isErr(r)).toBe(true);
        if (isErr(r)) {
            expect(r.error.kind).toBe('parse-error');
            expect(r.error.resourceFamily).toBe('flows');
            expect(r.error.responseKind).toBe('list');
            expect(r.error.issues.length).toBeGreaterThan(0);
            expect(r.error.issues[0].path).toEqual(['name']);
        }
    });

    it('does not leak ZodError shape', () => {
        const r = parseWith(schema, null, 'roles', 'detail');
        if (isErr(r)) {
            // ParseError exposes only the documented surface.
            const keys = Object.keys(r.error).sort();
            expect(keys).toEqual(['issues', 'kind', 'resourceFamily', 'responseKind']);
        }
    });
});

describe('isParseError', () => {
    it('narrows a ParseError-shaped object', () => {
        const e = { kind: 'parse-error', resourceFamily: 'flows', responseKind: 'list', issues: [] };
        expect(isParseError(e)).toBe(true);
    });

    it('rejects unrelated objects', () => {
        expect(isParseError({ kind: 'other' })).toBe(false);
        expect(isParseError(null)).toBe(false);
        expect(isParseError(undefined)).toBe(false);
        expect(isParseError('parse-error')).toBe(false);
    });
});
