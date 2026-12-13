// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The constraint-predicate PORT (spec 20260818-injected-constraint-checker).
//
// ## Why the predicate is injected rather than imported
//
// `.dependency-cruiser.cjs` carries two `severity: error` rules — `react-cannot-import-internal`
// and `zarel-public-no-internal-imports`, citing spec-036 FR-001 / ADR-0093: this package MUST NOT
// import any `@zarel-ai/*` package. So the rules the platform enforces cannot be read from here.
//
// They used to be COPIED instead, and that is the defect this port closes. The hand-written copy
// knew six constraint keys and silently ignored the rest, so a `pattern` nested inside `any_of`
// reached a reader looking for a top-level `pattern`, found none, and passed — the field read as
// validated and was not. Measured against the shipped contracts, that is `document_id`
// (CPF-or-CNPJ), `credit_score` (`all_of` bounds), `requested_amount` (`exclusive_minimum` plus
// `one_of` bands) and `code` (`not` a reserved prefix), plus the 30 fields declaring `unique`.
//
// The predicate therefore arrives the way visual primitives already do (`<PrimitivesProvider>`):
// a port declared here, satisfied by each host from the package the host may depend on. The
// registry's `checkFieldConstraints` (`@zarel-ai/contract-model/field-types`) satisfies it verbatim —
// the assignment at each host is what proves the two shapes agree.
//
// ## Why the result is a UNION
//
// The failure mode this replaces is not "the wrong answer", it is "an answer that looks complete".
// A checker that cannot settle a rule must say so, and a consumer must not be able to read the
// violations while dropping that fact on the floor. Hence `outcome`: a consumer reaching the
// deferred rules has to narrow to get them, and the DEFAULT — no checker injected at all —
// reports every declared rule as deferred rather than reporting a clean bill of health.

/** One violated rule, in the form the message catalogue can localize. */
export interface FieldConstraintViolation {
    /**
     * The rule identity — the constraint key, qualified where the key alone is ambiguous
     * (`format:email`). Never prose: prose cannot be translated at the display site.
     */
    readonly rule: string;
    /** What the rule required, for message interpolation. */
    readonly expected: unknown;
    /** What the value was, for message interpolation. */
    readonly actual: unknown;
    /**
     * The reasons underneath a CONJUNCTION, each separately actionable.
     *
     * `all_of` on its own says only "some rule failed"; the half a user can act on is "the ceiling
     * is 850", and the predicate has it. Alternatives (`any_of`/`one_of`) carry none by
     * construction — naming one branch's bound as if it were required misleads, because a CPF is
     * not wrong for failing the CNPJ pattern.
     */
    readonly causes?: readonly FieldConstraintViolation[];
}

/**
 * The verdict, and whether it is COMPLETE.
 *
 * Both branches carry `violations` — a definite violation is worth showing whether or not the rest
 * could be settled, and 22 of the 30 shipped fields declaring `unique` also declare value rules,
 * so suppressing them would make the form worse than it is today. Only the incomplete branch
 * carries `deferred`, so reaching it requires narrowing.
 *
 * @public
 */
export type FieldConstraintResult =
    /** Every rule this field declares was settled. `violations` is the whole answer. */
    | { readonly outcome: 'checked'; readonly violations: readonly FieldConstraintViolation[] }
    /** At least one declared rule could not be settled here; `deferred` names them. */
    | {
        readonly outcome: 'unevaluable';
        readonly violations: readonly FieldConstraintViolation[];
        readonly deferred: readonly string[];
    };

/**
 * The field as the predicate reads it — its type and its declared rules, nothing else.
 *
 * @public
 */
export interface ConstrainedField {
    readonly name: string;
    readonly fieldType: string;
    readonly constraints?: Readonly<Record<string, unknown>>;
}

/**
 * The port.
 *
 * TWO members, and the split is the point. The disclosure is a fact about the DECLARATION — the
 * form has to state it before the user has typed anything — while the verdict needs a value. One
 * member forced the form to ask the declaration question by probing `check(field, undefined)`,
 * which ran the whole evaluation (per-type predicates, composition recursion, structural dedup) to
 * read one list, and left "the deferred set must not depend on the value" as a comment nobody could
 * enforce. `deferred` has no value parameter, so the compiler enforces it instead.
 *
 * They cannot disagree in the implementation this exists for: `checkFieldConstraints` computes its
 * `deferred` by calling `deferredConstraints`, the same function this member is.
 *
 * @public
 */
export interface FieldConstraintChecker {
    /** The rules this checker cannot settle for that field — a property of the declaration alone. */
    deferred(field: ConstrainedField): readonly string[];
    /** The verdict for a candidate value, and whether it is complete. */
    check(field: ConstrainedField, value: unknown): FieldConstraintResult;
}

/**
 * The default, used when no `<FieldConstraintProvider>` is mounted: every declared rule is
 * reported DEFERRED.
 *
 * This is the fail-loud half of the port, and it is deliberate. A default that reported `checked`
 * with no violations would be the original defect wearing a new type — a field with rules nobody
 * evaluated, presented as validated. Instead an un-injected host shows the disclosure on every
 * constrained field, which is true and is visible on the first screen a developer opens.
 *
 * A field declaring NO rules is `checked` with no violations: there was nothing to settle, and
 * saying otherwise would put a disclosure on every plain text box in the product.
 */
export const deferAllConstraints: FieldConstraintChecker = {
    deferred: (field) => Object.keys(field.constraints ?? {}),
    check: (field) => {
        const declared = Object.keys(field.constraints ?? {});
        if (declared.length === 0) return { outcome: 'checked', violations: [] };
        return { outcome: 'unevaluable', violations: [], deferred: declared };
    },
};

/**
 * The rules a verdict left unsettled — `[]` when it settled everything.
 *
 * The exhaustive `switch` is the point: adding a third outcome to {@link FieldConstraintResult}
 * breaks this function at compile time rather than silently taking the `[]` path, which is how the
 * disclosure would go quiet without anyone noticing.
 */
export function deferredRules(result: FieldConstraintResult): readonly string[] {
    switch (result.outcome) {
    case 'checked':
        return [];
    case 'unevaluable':
        return result.deferred;
    }
}
