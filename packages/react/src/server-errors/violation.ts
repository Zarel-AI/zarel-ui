// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A server's refusal of one field under a named constraint rule, as a ServerError.
//
// The server enforces some rules no value can anticipate — `unique` is the one the registry
// declares unevaluable — and a refusal of one used to reach the form as the server's English
// sentence. Named by RULE, it renders through the same table and catalogue that word every rule
// the form checks itself, in the host's language, on the field.

import { constraintIssue } from '../validation/constraint-messages.js';
import type { ServerError } from './types.js';

/**
 * The `ServerError` for a server-side refusal of `field` under `rule`. Its message is an encoded
 * issue: a field renders it through `translateIssue`, and so does the form's alert when the field
 * is not in the form.
 *
 * @public
 */
export function serverViolation(field: string, rule: string): ServerError {
    return { field, message: constraintIssue({ rule, expected: undefined, actual: undefined }) };
}
