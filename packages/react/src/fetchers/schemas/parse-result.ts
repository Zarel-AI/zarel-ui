// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T004 — Result<T,E> + ParseError + parseWith helper.
 *
 * Library-local declarations so `@zarel-ai/react` (Layer 3) does not need
 * a new package dep on `@zarel-ai/core` for the spec.
 * Shape matches ADR-0018 (`Result<T,E>` and branded errors).
 */
import type { z } from 'zod';

export interface Ok<T> { readonly ok: true; readonly value: T }
export interface Err<E> { readonly ok: false; readonly error: E }
export type Result<T, E> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> { return { ok: true, value }; }
export function err<E>(error: E): Err<E> { return { ok: false, error }; }
export function isOk<T, E>(r: Result<T, E>): r is Ok<T> { return r.ok; }
export function isErr<T, E>(r: Result<T, E>): r is Err<E> { return !r.ok; }

export type ResourceFamily =
    | 'roles'
    | 'flows'
    | 'policies'
    | 'state-machines';

export interface ParseError {
    readonly kind: 'parse-error';
    readonly resourceFamily: ResourceFamily;
    readonly responseKind: 'list' | 'detail';
    readonly issues: ReadonlyArray<{
        readonly path: ReadonlyArray<string | number>;
        readonly message: string;
    }>;
}

export function isParseError(value: unknown): value is ParseError {
    return (
        typeof value === 'object' &&
        value !== null &&
        (value as { kind?: unknown }).kind === 'parse-error'
    );
}

/**
 * Parse `raw` against a zod schema and return a `Result`. The library's
 * stable `ParseError` shape isolates callers from zod's internal types.
 *
 * Generic over the schema (not over T) so callers get `z.output<S>` —
 * which respects `.default()` / `.transform()` directionality.
 */
export function parseWith<S extends z.ZodTypeAny>(
    schema: S,
    raw: unknown,
    resourceFamily: ResourceFamily,
    responseKind: 'list' | 'detail',
): Result<z.output<S>, ParseError> {
    const parsed = schema.safeParse(raw);
    if (parsed.success) return ok(parsed.data);
    const issues = parsed.error.issues.map((i) => ({
        // zod 4 types `path` as PropertyKey[] (may include symbols); the stable
        // ParseError shape is string/number segments, so coerce symbol keys.
        path: i.path.map((seg) => (typeof seg === 'symbol' ? seg.toString() : seg)),
        message: i.message,
    }));
    return err({
        kind: 'parse-error',
        resourceFamily,
        responseKind,
        issues,
    });
}
