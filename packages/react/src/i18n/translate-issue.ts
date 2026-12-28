// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — decode a ValidationIssue from an encoded message string and
// translate it to a user-visible string using the host-supplied `t`.
//
// The encoding is intentionally private to the compiler/decoder pair: the
// public surface for hosts running compiled validators outside library form
// components is `formState.errors[field].message` which they parse via this
// helper, OR they read the structured `ValidationIssue` directly via the
// `parseIssue` helper below.

import type { ValidationIssue } from '../validation/issue-types.js';
// The tag comes from the ENCODER rather than being spelled again here: an encoder and a decoder
// that each carry their own copy of the delimiter are one careless edit from silently disagreeing,
// and the symptom would be every validation message rendering as raw JSON.
import { ISSUE_TAG as TAG } from '../validation/issue-encoding.js';
import type { LibraryMessageKey } from './i18n-context.js';

type TranslateFn = (key: LibraryMessageKey, vars?: Record<string, string | number>) => string;

/**
 * Parse a Zod/react-hook-form `message` string back into a structured
 * {@link ValidationIssue}. Returns `null` for plain-string messages (e.g.,
 * those injected by a host's own `extend` step on `compileFieldValidator`).
 *
 * @public
 */
export function parseIssue(message: string | undefined): ValidationIssue | null {
    if (!message || !message.startsWith(TAG)) return null;
    try {
        const data: unknown = JSON.parse(message.slice(TAG.length));
        if (data !== null && typeof data === 'object' && 'key' in data && typeof data.key === 'string') {
            return data as ValidationIssue;
        }
    } catch {
        // Malformed payload — fall through and return null. Caller will
        // render the literal `message` string in this case.
    }
    return null;
}

/**
 * Translate a structured {@link ValidationIssue} using the host's `t`.
 * Hosts rendering forms outside library components call this directly
 * with their own `t`.
 *
 * If the input is a plain string (already-translated by a host's extension),
 * it is returned unchanged.
 *
 * @public
 */
export function translateIssue(
    input: ValidationIssue | string | undefined,
    t: TranslateFn,
): string | undefined {
    if (input === undefined) return undefined;
    if (typeof input === 'string') {
        const parsed = parseIssue(input);
        if (!parsed) return input;
        // The compiler only ever encodes library validation keys, so the
        // runtime `parsed.key` is always a LibraryMessageKey at this point.
        return t(parsed.key as LibraryMessageKey, parsed.params);
    }
    return t(input.key as LibraryMessageKey, input.params);
}
