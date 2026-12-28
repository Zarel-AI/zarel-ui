// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Doubles for the injected constraint predicate (spec 20260818-injected-constraint-checker).
//
// ## The rule these obey, and why
//
// **A double never evaluates a constraint.** Re-implementing `min_length` here would put a second
// copy of the predicate back into the package this spec just removed one from — and a test that
// asserts against its own copy proves nothing about the registry a real consumer injects. So each
// double returns a SCRIPTED answer; what the tests then pin is the WIRING: that the compiler asks,
// that violations become localized messages, that a deferred rule is disclosed and never silently
// treated as satisfied.
//
// The rules themselves are pinned where they live: `@zarel-ai/contract-model`'s
// `injected-constraint-checker.test.ts` and `record-validation`'s 87-case constraint-matrix golden.

import { deferredRules } from '../../validation/field-constraint-checker.js';
import type {
    ConstrainedField,
    FieldConstraintChecker,
    FieldConstraintResult,
    FieldConstraintViolation,
} from '../../validation/field-constraint-checker.js';

/**
 * Both members from one scripted answer, so a double cannot drift from itself the way a real
 * implementation could — `deferred` is read straight back out of the verdict.
 */
function from(result: FieldConstraintResult): FieldConstraintChecker {
    return { deferred: () => deferredRules(result), check: () => result };
}

/** Settles everything, finds nothing wrong. */
export const acceptsEverything: FieldConstraintChecker = from({ outcome: 'checked', violations: [] });

/** Settles everything, and always reports the given violations. */
export function reports(...violations: FieldConstraintViolation[]): FieldConstraintChecker {
    return from({ outcome: 'checked', violations });
}

/** Settles nothing: reports the named rules as deferred, with no violations. */
export function defers(...rules: string[]): FieldConstraintChecker {
    return from({ outcome: 'unevaluable', violations: [], deferred: rules });
}

/** Reports a violation AND a deferred rule — the mix that 22 of the 30 shipped `unique` fields hit. */
export function reportsAndDefers(
    violation: FieldConstraintViolation,
    ...rules: string[]
): FieldConstraintChecker {
    return from({ outcome: 'unevaluable', violations: [violation], deferred: rules });
}

export interface RecordedCall {
    readonly field: ConstrainedField;
    readonly value: unknown;
}

/** Records what it was asked, so a test can pin the VALUE the predicate is handed. */
export function recording(calls: RecordedCall[]): FieldConstraintChecker {
    return {
        deferred: () => [],
        check: (field, value): FieldConstraintResult => {
            calls.push({ field, value });
            return { outcome: 'checked', violations: [] };
        },
    };
}
