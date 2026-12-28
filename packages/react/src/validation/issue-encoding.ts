// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — the encoding of a structured {@link ValidationIssue} into the Zod error `message`
// string a form renderer reads back.
//
// Extracted from `compile-field-validator.ts` when the constraint catalogue became a second
// producer of encoded issues (spec 20260818-injected-constraint-checker). The tag was already
// spelled twice — once here and once in `translate-issue.ts`'s decoder — and a third copy is how
// an encoder and a decoder drift apart silently.

import type { LibraryMessageKey } from '../i18n/i18n-context.js';
import type { ValidationIssue } from './issue-types.js';

/**
 * Prefix distinguishing a structured issue from a plain-string message a host may inject through
 * `compileFieldValidator`'s `extend` hook. Read by the decoder in `../i18n/translate-issue`.
 */
export const ISSUE_TAG = '__zarel_i18n__';

/** Encode a {@link ValidationIssue} into a Zod error `message` string. */
export function encodeIssue(issue: ValidationIssue): string {
    return `${ISSUE_TAG}${JSON.stringify(issue)}`;
}

/**
 * The ONE construct that names a message key in this package's validators.
 *
 * `scripts/check-key-coverage.mjs` censuses calls to THIS function to decide which catalog keys
 * are live, so a key referenced any other way — a bare string in a lookup table, say — reads as
 * DEAD and fails that gate. Every catalogue entry therefore builds its message through this call.
 */
export function issue(key: LibraryMessageKey, params?: ValidationIssue['params']): string {
    return encodeIssue(params ? { key, params } : { key });
}
