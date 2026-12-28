// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Rule identity → localized message (spec 20260818-injected-constraint-checker).
//
// This is the PRESENTATION half of the split, and it is the half that stays in this package: the
// registry owns whether a value satisfies a rule, this owns what a human is told when it does not.
// Nothing here reads a value or a declared bound to decide anything — every entry receives a
// violation the predicate already produced.
//
// Every key is named inside an `issue(...)` call because `scripts/check-key-coverage.mjs` censuses
// exactly that construct to decide which catalog entries are live; a table of bare key strings
// would read as five dead keys and fail that gate.

import type { LibraryMessageKey } from '../i18n/i18n-context.js';
import { issue } from './issue-encoding.js';
import type { FieldConstraintViolation } from './field-constraint-checker.js';

type Encode = (violation: FieldConstraintViolation) => string;

/** Render a bound for interpolation. `expected` is `unknown` by construction. */
function shown(value: unknown): string | number {
    if (typeof value === 'number' || typeof value === 'string') return value;
    return JSON.stringify(value) ?? String(value);
}

const BY_RULE: Readonly<Record<string, Encode>> = {
    // ── string family ──────────────────────────────────────────────────────────────────────
    min_length: (v) => issue('validation.minLength', { min: shown(v.expected) }),
    max_length: (v) => issue('validation.maxLength', { max: shown(v.expected) }),
    pattern: () => issue('validation.pattern'),
    // `format` carries its identity in the rule, because `format: email` and `format: phone` are
    // different sentences to a human and the predicate's `expected` is operator prose.
    'format:email': () => issue('validation.invalidEmail'),
    'format:uri': () => issue('validation.invalidUrl'),
    'format:url': () => issue('validation.invalidUrl'),
    'format:date-time': () => issue('validation.invalidDate'),
    'format:phone': () => issue('validation.invalidPhone'),

    // ── numeric family (shared by number, duration and currency's amount) ──────────────────
    minimum: (v) => issue('validation.minimum', { min: shown(v.expected) }),
    maximum: (v) => issue('validation.maximum', { max: shown(v.expected) }),
    exclusive_minimum: (v) => issue('validation.exclusiveMinimum', { min: shown(v.expected) }),
    exclusive_maximum: (v) => issue('validation.exclusiveMaximum', { max: shown(v.expected) }),
    multiple_of: (v) => issue('validation.multipleOf', { step: shown(v.expected) }),
    non_negative: () => issue('validation.nonNegative'),
    currency_codes: (v) => issue('validation.currencyCodes', { codes: Array.isArray(v.expected) ? v.expected.join(', ') : shown(v.expected) }),

    // ── collection family (reference[]) ────────────────────────────────────────────────────
    min_items: (v) => issue('validation.minItems', { min: shown(v.expected) }),
    max_items: (v) => issue('validation.maxItems', { max: shown(v.expected) }),
    unique_items: () => issue('validation.uniqueItems'),

    // ── rules only the server can settle ───────────────────────────────────────────────────
    // Reached through `serverViolation`: no value predicate here evaluates `unique`.
    unique: () => issue('validation.unique'),

    // ── composition ────────────────────────────────────────────────────────────────────────
    all_of: () => issue('validation.allOf'),
    any_of: () => issue('validation.anyOf'),
    one_of: () => issue('validation.oneOf'),
    not: () => issue('validation.notAllowed'),
};

/**
 * The message for a violation — TOTAL by construction.
 *
 * A rule this catalogue does not know still reaches the user, named. Returning null and letting the
 * caller skip is precisely the shape of the defect this spec closes: a rule the platform enforced
 * and the form said nothing about.
 */
export function constraintIssue(violation: FieldConstraintViolation): string {
    // `Object.hasOwn`, not a truthiness check: an object-literal lookup resolves UP the prototype
    // chain, so `rule: 'constructor'` would return `Object` — a function, so the guard passes — and
    // `encode(violation)` would then return an object where a message string is required. `rule` is
    // a string this package does not choose (the port is public; a host supplies the checker), so
    // the lookup has to be an OWN-property question.
    const encode = Object.hasOwn(BY_RULE, violation.rule) ? (Object.prototype.hasOwnProperty.call(BY_RULE, violation.rule) ? BY_RULE[violation.rule] : undefined) : undefined;
    if (encode !== undefined) return encode(violation);
    return issue('validation.constraintViolated', { rule: violation.rule });
}

/**
 * The disclosure shown when the checker could not settle every rule — it NAMES them, because
 * "some rules are checked on the server" on 30 of the shipped constrained fields is a badge nobody
 * reads twice.
 *
 * Translated HERE rather than encoded, because it is not a Zod issue: it is prose the field renders
 * next to its description, and its parameter is itself a list of translated rule names — which an
 * encoded issue cannot carry (the encoding holds plain values, resolved once at the display site).
 *
 * A rule with no name of its own is disclosed by its key rather than dropped, same discipline as
 * {@link constraintIssue}.
 */
export function describeDeferredRules(deferred: readonly string[], t: Translate): string {
    return t('validation.serverValidated', { rules: deferred.map((rule) => ruleName(rule, t)).join(', ') });
}

type Translate = (key: LibraryMessageKey, vars?: Record<string, string | number>) => string;

/**
 * `unique` is the only rule the registry declares unevaluable — enforced by reading
 * `constraints.unique` (the DB reflection trigger plus the app-level pre-check), which no value
 * can anticipate. `composition` is the evaluator's structural refusal. `UNEVALUATED_CONSTRAINTS` is
 * the source of the first fact and `lint-one-field-validator` clause 3 keeps it exact; anything
 * else reaching here is a rule this build has no name for, and showing the key beats showing
 * nothing.
 */
function ruleName(rule: string, t: Translate): string {
    // A `switch` rather than a lookup table, for the reason spelled out in `constraintIssue`: a
    // table indexed by a string this package does not choose answers for `'constructor'` and
    // `'toString'` too.
    switch (rule) {
    case 'unique':
        return t('validation.ruleUnique');
    case 'composition':
        return t('validation.ruleComposition');
    default:
        return rule;
    }
}
