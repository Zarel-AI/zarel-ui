// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The seam this package owns after the predicate moved out (spec 20260818-injected-constraint-checker).
//
// What used to live here — `string-format.test.ts`, a hand-copied mirror of the server's five
// format regexes, whose own header said it existed "so the two agree" — is gone with the copy it
// guarded. Whether `a@b` is an email is pinned where the predicate lives: `record-validation`'s
// 87-case constraint-matrix golden and `authoring/packages/contract-model`'s
// `injected-constraint-checker.test.ts`. §5.13c — when an invariant moves between modules, its gate
// moves with it.
//
// What this file pins is the WIRING, which is now this package's whole job in the matter: the
// compiler ASKS, the answer becomes a localized message, and a rule nobody settled is never
// presented as satisfied.

import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator, toConstrainedField } from '../../validation/compile-field-validator.js';
import { deferAllConstraints, deferredRules } from '../../validation/field-constraint-checker.js';
import { parseIssue } from '../../i18n/translate-issue.js';
import {
    acceptsEverything,
    defers,
    recording,
    reports,
    reportsAndDefers,
    type RecordedCall,
} from './constraint-checker-doubles.js';

function field(overrides: Partial<FieldToolDefinition> = {}): FieldToolDefinition {
    return { name: 'f', type: 'string', required: false, ...overrides } as FieldToolDefinition;
}

/** The issue keys a parse produced, in order. */
function issueKeys(schema: ReturnType<typeof compileFieldValidator>, value: unknown): string[] {
    const result = schema.safeParse(value);
    if (result.success) return [];
    return result.error.issues.map((i) => parseIssue(i.message)?.key ?? i.message);
}

describe('the compiler asks the injected predicate', () => {
    it('turns a reported violation into a localizable issue', () => {
        const schema = compileFieldValidator(
            field({ constraints: { min_length: 5 } }),
            { checkConstraints: reports({ rule: 'min_length', expected: 5, actual: 2 }) },
        );
        expect(issueKeys(schema, 'ab')).toEqual(['validation.minLength']);
    });

    it('carries the bound into the message parameters', () => {
        const schema = compileFieldValidator(
            field({ constraints: { maximum: 850 } }),
            { checkConstraints: reports({ rule: 'maximum', expected: 850, actual: 9999 }) },
        );
        const parsed = parseIssue(schema.safeParse('x').error!.issues[0]!.message);
        expect(parsed).toEqual({ key: 'validation.maximum', params: { max: 850 } });
    });

    it('renders a rule the catalogue does not know rather than dropping it', () => {
        // The failure this forbids is the original defect in miniature: a rule the platform
        // enforces and the form says nothing about.
        const schema = compileFieldValidator(
            field({ constraints: { invented_rule: 1 } }),
            { checkConstraints: reports({ rule: 'invented_rule', expected: 1, actual: 0 }) },
        );
        const parsed = parseIssue(schema.safeParse('x').error!.issues[0]!.message);
        expect(parsed).toEqual({ key: 'validation.constraintViolated', params: { rule: 'invented_rule' } });
    });

    it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])(
        'treats a rule named %s as UNKNOWN, not as an inherited catalogue entry',
        (rule) => {
            // An object-literal lookup resolves up the prototype chain, so `BY_RULE['constructor']`
            // is `Object` — callable, so a truthiness guard passes, and the "message" is then an
            // object where zod wants a string. The port is public: a host supplies the checker, so
            // this package does not choose the rule names it is handed.
            const schema = compileFieldValidator(
                field({ constraints: { [rule]: 1 } }),
                { checkConstraints: reports({ rule, expected: 1, actual: 0 }) },
            );
            const parsed = parseIssue(schema.safeParse('x').error!.issues[0]!.message);
            expect(parsed).toEqual({ key: 'validation.constraintViolated', params: { rule } });
        },
    );

    it('reports EVERY violation, not just the first', () => {
        const schema = compileFieldValidator(
            field({ constraints: { min_length: 5, pattern: '^z' } }),
            {
                checkConstraints: reports(
                    { rule: 'min_length', expected: 5, actual: 2 },
                    { rule: 'pattern', expected: '^z', actual: 'ab' },
                ),
            },
        );
        expect(issueKeys(schema, 'ab')).toEqual(['validation.minLength', 'validation.pattern']);
    });

    it('shows the violations it DID find even when the verdict is incomplete', () => {
        // 22 of the 30 shipped fields declaring `unique` also declare value rules. Suppressing
        // those because one rule is deferred would make the form worse than it was.
        const schema = compileFieldValidator(
            field({ constraints: { unique: true, min_length: 5 } }),
            { checkConstraints: reportsAndDefers({ rule: 'min_length', expected: 5, actual: 2 }, 'unique') },
        );
        expect(issueKeys(schema, 'ab')).toEqual(['validation.minLength']);
    });

    it('renders a conjunction\'s causes alongside it — "the ceiling is 850" is the actionable half', () => {
        const schema = compileFieldValidator(
            field({ type: 'number', constraints: { all_of: [{ minimum: 300 }, { maximum: 850 }] } }),
            {
                checkConstraints: reports({
                    rule: 'all_of',
                    expected: 'all sub-schemas must match (failed at index 1)',
                    actual: 'prose the consumer cannot translate',
                    causes: [{ rule: 'maximum', expected: 850, actual: 9999 }],
                }),
            },
        );
        const issues = schema.safeParse(9999).error!.issues.map((i) => parseIssue(i.message));
        expect(issues).toEqual([
            { key: 'validation.allOf' },
            { key: 'validation.maximum', params: { max: 850 } },
        ]);
    });

    it('does not run the rules on an untouched EMPTY ARRAY — that is presence\'s business', () => {
        // `reference[]` with `min_items: 1`: checking only `undefined | null | ''` let `[]` reach
        // the predicate, so a required field showed "Required" and "Select at least 1" stacked for
        // one emptiness, and an OPTIONAL one blocked submit on a field nobody touched.
        const calls: RecordedCall[] = [];
        const schema = compileFieldValidator(
            field({ type: 'reference[]', constraints: { min_items: 1 } }),
            { checkConstraints: recording(calls) },
        );
        expect(schema.safeParse([]).success).toBe(true);
        expect(calls).toEqual([]);
    });

    it('treats a non-object `constraints` DTO as absent rather than indexing its characters', () => {
        // `Object.keys('unique')` answers `['0','1','2','3','4','5']`, and the field would then
        // disclose "Checked when you save: 0, 1, 2, 3, 4, 5".
        const malformed = { name: 'f', type: 'string', required: false, constraints: 'unique' } as unknown as FieldToolDefinition;
        expect(toConstrainedField(malformed).constraints).toBeUndefined();
        expect(deferAllConstraints.deferred(toConstrainedField(malformed))).toEqual([]);
    });

    it('does not run the rules on an untouched optional value', () => {
        const calls: RecordedCall[] = [];
        const schema = compileFieldValidator(
            field({ constraints: { min_length: 5 } }),
            { checkConstraints: recording(calls) },
        );
        expect(schema.safeParse('').success).toBe(true);
        expect(calls).toEqual([]);
    });

    it('hands the predicate the value the REQUEST will carry, not the parsed one', () => {
        // A `date` parses to a Date, which the request serializes as its ISO string — and that is
        // what the write boundary evaluates the same rules against. Handing over the Date instead
        // would hit `date`'s shape guard and come back with no errors: a silent pass.
        const calls: RecordedCall[] = [];
        const schema = compileFieldValidator(
            field({ type: 'date', constraints: { pattern: '^2026' } }),
            { checkConstraints: recording(calls) },
        );
        schema.safeParse('2026-03-18T00:00:00.000Z');
        expect(calls).toHaveLength(1);
        expect(calls[0]!.value).toBe('2026-03-18T00:00:00.000Z');
    });

    it('asks for EVERY field type, including the ones with no client-side shape check', () => {
        // `reference[]` was routed to the degraded validator, which accepts any value — so
        // `min_items` / `max_items` / `unique_items` were enforced nowhere the user could see.
        // A value each type's own SHAPE check accepts, so a skipped call can only mean the
        // predicate was never wired for that type.
        const sample: ReadonlyArray<[string, unknown]> = [
            ['string', 'a'],
            ['markdown', 'a'],
            ['number', 1],
            ['duration', 1],
            ['boolean', true],
            ['enum', 'a'],
            ['date', '2026-03-18'],
            ['datetime', '2026-03-18T14:30:00Z'],
            ['time', '09:00:00'],
            ['period', 'P1D'],
            ['currency', { amount: 1, currency_code: 'BRL' }],
            ['reference', 'r1'],
            ['reference[]', ['r1']],
            // The declared shapes, now that both have a shape check: `{ line1 }` and `{ lat, lon }`
            // were values it refuses, so these rows no longer isolated the wiring.
            ['address', { street: 'x', city: 'x', country: 'x' }],
            ['geolocation', { latitude: 0, longitude: 0 }],
            ['a-type-this-build-has-never-heard-of', 'a'],
        ];
        for (const [type, value] of sample) {
            const calls: RecordedCall[] = [];
            const schema = compileFieldValidator(
                field({ type, options: ['a'], constraints: { unique: true } }),
                { checkConstraints: recording(calls) },
            );
            schema.safeParse(value);
            expect(calls.map((c) => c.field.fieldType)).toEqual([type]);
        }
    });

    it('passes the field name and rules through untouched', () => {
        const calls: RecordedCall[] = [];
        const constraints = { any_of: [{ pattern: '^a' }] };
        compileFieldValidator(field({ name: 'document_id', constraints }), { checkConstraints: recording(calls) })
            .safeParse('zzz');
        expect(calls[0]!.field).toEqual({ name: 'document_id', fieldType: 'string', constraints });
    });
});

describe('the default is DEFERRED, never a clean bill of health', () => {
    it('reports every declared rule as deferred when no checker is injected', () => {
        const view = toConstrainedField(field({ constraints: { min_length: 5, any_of: [{ pattern: '^a' }] } }));
        const result = deferAllConstraints.check(view, 'ab');
        // The declaration-only member answers the same set WITHOUT a value, which is what the
        // disclosure asks and what the compiler now enforces (`deferred` takes no value).
        expect(deferAllConstraints.deferred(view)).toEqual(['min_length', 'any_of']);
        expect(result).toEqual({
            outcome: 'unevaluable',
            violations: [],
            deferred: ['min_length', 'any_of'],
        });
    });

    it('does NOT report a violation it never evaluated — the schema still parses', () => {
        // The one-argument call stays valid (`compileFieldValidator` is a pinned public export), and
        // what it must not do is invent a verdict in either direction.
        const schema = compileFieldValidator(field({ constraints: { min_length: 5 } }));
        expect(schema.safeParse('ab').success).toBe(true);
    });

    it('settles a field that declares nothing — a plain text box gets no disclosure', () => {
        expect(deferAllConstraints.check(toConstrainedField(field()), 'x'))
            .toEqual({ outcome: 'checked', violations: [] });
        expect(deferAllConstraints.deferred(toConstrainedField(field()))).toEqual([]);
    });
});

describe('deferredRules — the union is what makes the disclosure unmissable', () => {
    it('is empty for a complete verdict', () => {
        expect(deferredRules({ outcome: 'checked', violations: [] })).toEqual([]);
    });

    it('names the unsettled rules for an incomplete one', () => {
        expect(deferredRules(defers('unique').check(toConstrainedField(field()), undefined))).toEqual(['unique']);
    });

    it('is empty when the injected checker settles everything', () => {
        expect(deferredRules(acceptsEverything.check(toConstrainedField(field()), undefined))).toEqual([]);
    });
});
