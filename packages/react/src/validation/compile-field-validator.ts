// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Compiles ONE catalog field into the Zod schema a form resolver runs.
//
// ## What this file owns, and what it stopped owning
//
// It owns the three things a DOM form owns and a write boundary does not: COERCION (a text input
// yields `'42'`, not `42`), PRESENCE (empty-vs-untouched, and `required` as the user experiences
// it), and the i18n-ENCODED message a renderer decodes at the display site.
//
// It no longer owns the RULES. It used to be a third compiler of the field descriptor — beside the
// registry's predicates and the MCP tool-schema builder — and being hand-written, it was the weakest
// and the one a human types into. It read six constraint keys and silently ignored the rest, so a
// `pattern` nested inside `any_of` reached a reader looking for a top-level `pattern`, found none,
// and passed. The field read as validated and was not. The predicate now arrives injected
// (`./field-constraint-checker`), because this package may not import the package that owns
// it.
//
// The type SHAPE checks that remain (the time-of-day and period parsers, the `currency` amount, the
// `address` parts and `geolocation` coordinates, the date coercers) are deliberately not
// constraints: they are the client half of type validation, which owns the DOM string the
// registry's `zodSchema` never sees. The parsers live in `./coercers` because the INPUT for each of
// those types asks the same question — a form that accepted what its own validator refuses is the
// defect `time` and `period` shipped with, and two copies of a format is how it comes back.

import { z, type ZodTypeAny } from 'zod';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { numberFromInput, dateFromInput, isEmpty, periodFromInput, timeOfDayFromInput } from './coercers.js';
import { issue } from './issue-encoding.js';
import { constraintIssue } from './constraint-messages.js';
import {
    deferAllConstraints,
    type ConstrainedField,
    type FieldConstraintChecker,
    type FieldConstraintViolation,
} from './field-constraint-checker.js';

export interface CompileFieldValidatorOptions {
    extend?: (schema: ZodTypeAny) => ZodTypeAny;
    /**
     * The injected constraint predicate.
     *
     * OPTIONAL because `compileFieldValidator` is a pinned public export and the one-argument call
     * must stay valid. Omitting it does NOT mean "no rules": the default reports every declared
     * rule as deferred, so the form discloses that nothing evaluated them rather than presenting the
     * field as validated.
     */
    checkConstraints?: FieldConstraintChecker;
}

/**
 * The field as the predicate reads it. The ONE place this package converts a catalog field into a
 * constraint-bearing view, so `constraints` has a single reader and no code path can start
 * inspecting individual keys again.
 */
export function toConstrainedField(field: FieldToolDefinition): ConstrainedField {
    const rules = field.constraints;
    return {
        name: field.name,
        fieldType: field.type,
        // `FieldToolDefinition.constraints` is `Record<string, unknown>` on the wire and nothing in
        // this package validates it. A non-object survives to `Object.keys`, which answers for a
        // STRING with its character indices — so one malformed catalog projection would disclose
        // "Checked when you save: 0, 1, 2, 3, 4, 5" on a field, in a mechanism whose entire value is
        // that a user can believe it. The predecessor guarded this inside `readRules`; deleting the
        // per-key reader deleted its guard along with it.
        constraints: rules !== null && typeof rules === 'object' && !Array.isArray(rules)
            ? rules
            : undefined,
    };
}

/**
 * Layer the injected predicate onto a compiled schema.
 *
 * `toWire` maps the parsed value to the form the REQUEST will carry, because that is the value the
 * write boundary evaluates the same rules against. Only `date`/`datetime` need it: they coerce to a
 * `Date`, which serializes to the ISO string the server sees. Handing the predicate a `Date`
 * instead would hit each type module's shape guard and return no errors at all — a silent pass
 * wearing the shape of a clean bill of health.
 *
 * The two composers reach the value differently — create reads the resolver's parsed `values`,
 * update reads `form.getValues()` — and this hook is correct for both because every input stores
 * the COERCED value, not the DOM string: `DatePickerProps.onChange` is typed
 * `(value: Date | undefined) => void`, `DateTimeInput` emits `new Date(raw)`, and `NumberInput`
 * emits `numberFromInput(raw)`. Making the two composers share one source was tried and reverted:
 * it changed no payload any conforming host produces, no test could tell the versions apart, and it
 * would have turned a CLEARED enum from `''` into an omitted key.
 *
 * It is TOTAL, taking `unknown` and narrowing, rather than typed to the parsed shape it expects.
 * The typed version read `(parsed: never) => unknown`, and `never` is assignable to every parameter
 * type — so the one seam whose whole job is pairing a parsed type with a wire type accepted any
 * mapper at all, and a mis-paired one would have thrown inside the resolver and taken down the form
 * render rather than producing a validation error.
 *
 * An absent or empty value is PRESENCE's business: running the rules on `''` would make every
 * optional constrained field error while still untouched. Emptiness is `isEmpty`'s definition —
 * the one this package already uses — which counts the empty ARRAY too. Checking only
 * `undefined | null | ''` let an untouched `reference[]` reach `min_items`, so a required one
 * showed "Required" and "Select at least 1" stacked for the same emptiness, and an OPTIONAL one
 * blocked submit on a field the user never touched.
 */
function withConstraints(
    schema: ZodTypeAny,
    field: FieldToolDefinition,
    options: CompileFieldValidatorOptions | undefined,
    toWire: (parsed: unknown) => unknown = (parsed) => parsed,
): ZodTypeAny {
    const check = options?.checkConstraints ?? deferAllConstraints;
    const view = toConstrainedField(field);
    return schema.superRefine((value: unknown, ctx: z.RefinementCtx) => {
        if (isEmpty(value)) return;
        const result = check.check(view, toWire(value));
        for (const violation of result.violations) {
            addViolation(ctx, violation);
        }
    });
}

/**
 * One violation, plus the reasons underneath it.
 *
 * A conjunction's causes are each separately actionable — "the ceiling is 850" is the half a user
 * can act on, and `all_of` alone says only "some rule failed". Alternatives (`any_of`/`one_of`)
 * carry no causes by construction, so this recursion is one level deep in practice.
 */
function addViolation(ctx: z.RefinementCtx, violation: FieldConstraintViolation): void {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: constraintIssue(violation) });
    for (const cause of violation.causes ?? []) addViolation(ctx, cause);
}

function buildString(field: FieldToolDefinition): ZodTypeAny {
    const schema = z.string();
    return field.required
        // Normalize null → '' so a server-supplied null fires the encoded required
        // message rather than a raw Zod invalid_type error.
        ? z.preprocess(
            (v) => (v === null ? '' : v),
            schema.min(1, issue('validation.required')),
        )
        // Normalize null → undefined so a server-supplied null is treated as absent.
        : z.preprocess(
            (v) => (v === null ? undefined : v),
            schema.optional().or(z.literal('')),
        );
}

function buildNumber(field: FieldToolDefinition): ZodTypeAny {
    const base = z.preprocess((raw) => numberFromInput(raw), z.number({
        error: issue('validation.invalidNumber'),
    }).optional());

    return base.superRefine((value, ctx) => {
        if (value === undefined && field.required) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
        }
    });
}

function buildBoolean(field: FieldToolDefinition): ZodTypeAny {
    if (field.required) {
        return z
            .boolean()
            .refine((v) => v === true, { message: issue('validation.required') });
    }
    return z.boolean().optional();
}

function buildEnum(field: FieldToolDefinition): ZodTypeAny {
    const options = field.options ?? [];
    if (options.length === 0) {
        if (field.required) return z.string().min(1, issue('validation.required'));
        return z.string().optional().or(z.literal(''));
    }
    const enumSchema = z.enum(options as [string, ...string[]], {
        error: () => issue('validation.enumValue', { options: options.join(', ') }),
    });
    if (field.required) {
        return enumSchema.refine((v) => v.length > 0, { message: issue('validation.required') });
    }
    // Normalize '' → undefined and keep a plain optional enum. Avoids a
    // `.or(z.literal(''))` union: zod 4 reports union failures as a single
    // wrapping invalid_union issue, which would bury the localized enum
    // message the form renderer reads from the top-level issue.
    return z.preprocess((v) => (v === '' ? undefined : v), enumSchema.optional());
}

/**
 * `enum[]` — the closed value LIST (spec `20260818-132747-closed-set-field-type`).
 *
 * The client half of TYPE validation, like `buildTime` and the `currency` amount above and for
 * the same reason: the form owns the value the DOM produced, which the registry's `zodSchema`
 * never sees. The write boundary stays authoritative (ADR-0045 §3).
 *
 * Built from `z.array(z.enum(options))` — the SAME native constructors the field type's own
 * `ZodProducing` uses, not a hand-rolled membership loop. That matters twice: a `.refine()`
 * would drop the member list from any schema derived off this (a past defect, shipped when
 * `format: phone` moved from `.regex()` to `.refine()`), and a loop here would be a second
 * implementation of a predicate that has an owner. This package may not import the
 * package that owns it, which is why the CONSTRAINT predicate
 * arrives injected — but membership is type validation, not a constraint, so it is expressed
 * declaratively rather than reimplemented.
 *
 * A non-array value reports the same "one of …" message as an out-of-vocabulary item, and
 * deliberately: it cannot come from this package's own input (the checkbox group always emits
 * an array), so it means the stored value is not a list — and naming the allowed values is
 * still the most actionable thing to say.
 */
function buildEnumArray(field: FieldToolDefinition): ZodTypeAny {
    const options = field.options ?? [];
    const items = z.array(options.length > 0
        ? z.enum(options as [string, ...string[]])
        : z.string());
    return z.unknown().superRefine((value, ctx) => {
        if (isEmpty(value)) {
            if (field.required) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
            }
            return;
        }
        if (!items.safeParse(value).success) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: issue('validation.enumValue', { options: options.join(', ') }),
            });
        }
    });
}

function buildDate(field: FieldToolDefinition): ZodTypeAny {
    const base = z.preprocess(
        (raw) => dateFromInput(raw),
        z.date({ error: issue('validation.invalidDate') }).optional(),
    );
    return base.superRefine((value, ctx) => {
        if (value === undefined && field.required) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
        }
    });
}

function buildDatetime(field: FieldToolDefinition): ZodTypeAny {
    // NG-003: a `datetime` may carry an RFC 9557 named-zone suffix
    // (`2026-03-18T14:30:00-04:00[America/New_York]`) that `new Date()` cannot
    // parse. Strip the `[Zone]` tag before coercing to a Date for client-side
    // validity; the server (record-validation) is authoritative for zone/DST.
    const base = z.preprocess(
        (raw) => dateFromInput(typeof raw === 'string' ? raw.replace(/\[[^\]]+\]$/, '') : raw),
        z.date({ error: issue('validation.invalidDate') }).optional(),
    );
    return base.superRefine((value, ctx) => {
        if (value === undefined && field.required) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
        }
    });
}

// NG-D: a `time` is a zoneless string `HH:mm:ss[.fff≤3]`. `timeOfDayFromInput` is the client-side
// format + range check (the shape alone accepts `24:00:00`), shared with the `time` input; the
// server (record-validation) is authoritative for canonicalization.
function buildTime(field: FieldToolDefinition): ZodTypeAny {
    return z.unknown().superRefine((value, ctx) => {
        if (value === undefined || value === null || value === '') {
            if (field.required) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
            return;
        }
        if (timeOfDayFromInput(value) === undefined) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.invalidTime') });
        }
    });
}

// NG-B: a `period` is a pure-calendar ISO-8601 span `P[n]Y[n]M[n]W[n]D` (no time part).
// `periodFromInput` is the client-side shape check (a self-contained parser — UI has no engine
// dep), shared with the `period` input; the server canonicalizes + is authoritative.
function buildPeriod(field: FieldToolDefinition): ZodTypeAny {
    return z.unknown().superRefine((value, ctx) => {
        if (value === undefined || value === null || value === '') {
            if (field.required) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
            return;
        }
        if (periodFromInput(value) === undefined) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.invalidPeriod') });
        }
    });
}

/**
 * `currency` — the `{ amount, currency_code }` primitive. Only the AMOUNT is checked here: the
 * code comes from the field's declaration (`config.default_currency`) rather than from user input,
 * so requiring it client-side would block a form on a contract defect the user cannot fix. The
 * write boundary is authoritative for the code (ADR-0045 §3).
 *
 * Before this, `currency` routed to `buildDegraded`, which accepts ANY value — so the form's own
 * validator had nothing to say about the field whose input was emitting an unsaveable shape.
 */
function buildCurrency(field: FieldToolDefinition): ZodTypeAny {
    return z.unknown().superRefine((value, ctx) => {
        if (value === undefined || value === null || value === '') {
            if (field.required) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
            }
            return;
        }
        const amount = value !== null && typeof value === 'object'
            ? (value as Record<string, unknown>).amount
            : undefined;
        if (typeof amount !== 'number' || !Number.isFinite(amount)) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.invalidNumber') });
        }
    });
}

/**
 * A composite value's parts, READ in place. Not `objectFromInput`, which copies: the resolver runs
 * every field's schema on each change once a field is touched, and this only reads.
 */
function heldParts(value: unknown): Readonly<Record<string, unknown>> {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value as Record<string, unknown>
        : {};
}

/**
 * The parts the write boundary checks, each with the message that names it.
 *
 * Mirrors `address.ts`'s `Validatable` exactly — `street`, `city` and `country` must be strings, and
 * `state`/`zip` must be strings when present — and nothing stricter: an empty string is a string the
 * boundary stores, so it is not refused here either (ADR-0045 §3: a client rule the platform does not
 * hold makes a saveable value unsaveable). `AddressInput` never emits `''`; it DROPS an emptied part,
 * which is exactly the absence this names on the field instead of in a server-error banner.
 *
 * One key per part because a message parameter is substituted untranslated, and the part's name has
 * to read in the person's language. A part present as a non-string renders as an empty box
 * (`partText`), so "enter the street" is what the person sees to do in both cases.
 */
const ADDRESS_PARTS = [
    { part: 'street', required: true, message: issue('validation.addressStreet') },
    { part: 'city', required: true, message: issue('validation.addressCity') },
    { part: 'state', required: false, message: issue('validation.addressState') },
    { part: 'zip', required: false, message: issue('validation.addressZip') },
    { part: 'country', required: true, message: issue('validation.addressCountry') },
] as const;

/**
 * `address` — the `{ street, city, state?, zip?, country }` primitive. Before this it routed to
 * `buildDegraded`, so a half-filled address — the shape `AddressInput` emits on purpose — passed the
 * form and came back as `expected "string (street)"` from the boundary.
 *
 * A value that is not an object at all (one written under the old JSON-textarea fallback) reads as
 * one with no parts, because that is how `AddressInput` renders it: five empty boxes.
 */
function buildAddress(field: FieldToolDefinition): ZodTypeAny {
    return z.unknown().superRefine((value, ctx) => {
        if (value === undefined || value === null || value === '') {
            if (field.required) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
            }
            return;
        }
        const held = heldParts(value);
        for (const { part, required, message } of ADDRESS_PARTS) {
            const present = held[part] !== undefined;
            if ((required || present) && typeof held[part] !== 'string') {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message });
            }
        }
    });
}

/**
 * The two coordinates `geolocation.ts`'s `Validatable` requires as numbers, each with its message.
 *
 * Finite, as `buildCurrency`'s amount is: `JSON.stringify` writes `NaN` and `Infinity` as `null`, so
 * a non-finite number in the form is a `null` on the wire, which the boundary refuses. There is NO
 * WGS84 range rule: the boundary checks only `typeof === 'number'`, so a range here would be the form
 * refusing what the platform stores. The range lives on the control (`GeolocationInput`'s `min`/
 * `max`) as an affordance, not as enforcement.
 */
const COORDINATES = [
    { key: 'latitude', message: issue('validation.geolocationLatitude') },
    { key: 'longitude', message: issue('validation.geolocationLongitude') },
] as const;

/**
 * `geolocation` — the `{ latitude, longitude }` primitive. `GeolocationInput` contributes no key for
 * a box that does not hold a number, so a point with one coordinate is a value it emits; this is what
 * reports the missing one on the field rather than letting the boundary answer
 * `expected "number (longitude)"`.
 */
function buildGeolocation(field: FieldToolDefinition): ZodTypeAny {
    return z.unknown().superRefine((value, ctx) => {
        if (value === undefined || value === null || value === '') {
            if (field.required) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
            }
            return;
        }
        const held = heldParts(value);
        for (const { key, message } of COORDINATES) {
            if (!Number.isFinite(held[key])) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message });
            }
        }
    });
}

function buildDegraded(field: FieldToolDefinition): ZodTypeAny {
    return z.unknown().superRefine((value, ctx) => {
        if (!field.required) return;
        if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue('validation.required') });
        }
    });
}

/** The request carries what `JSON.stringify` makes of a `Date`, which is exactly its ISO string. */
const dateToWire = (parsed: unknown): unknown => (parsed instanceof Date ? parsed.toISOString() : parsed);

export function compileFieldValidator(
    field: FieldToolDefinition,
    options?: CompileFieldValidatorOptions,
): ZodTypeAny {
    let schema: ZodTypeAny;
    switch (field.type) {
    case 'string':
    case 'markdown':
        schema = withConstraints(buildString(field), field, options);
        break;
    case 'number':
    case 'duration': // ADR-0122: number-backed (milliseconds)
        schema = withConstraints(buildNumber(field), field, options);
        break;
    case 'boolean':
        schema = withConstraints(buildBoolean(field), field, options);
        break;
    case 'enum':
        schema = withConstraints(buildEnum(field), field, options);
        break;
    case 'enum[]': // a closed value LIST — array constraints reach it through the injected checker
        schema = withConstraints(buildEnumArray(field), field, options);
        break;
    case 'date':
        schema = withConstraints(buildDate(field), field, options, dateToWire);
        break;
    case 'datetime': // NG-003: accepts a parseable moment incl. a named-zone suffix
        schema = withConstraints(buildDatetime(field), field, options, dateToWire);
        break;
    case 'time': // NG-D: zoneless time-of-day HH:mm:ss[.fff]
        schema = withConstraints(buildTime(field), field, options);
        break;
    case 'period': // NG-B: calendar span P[n]Y[n]M[n]W[n]D
        schema = withConstraints(buildPeriod(field), field, options);
        break;
    case 'currency':
        schema = withConstraints(buildCurrency(field), field, options);
        break;
    case 'address':
        schema = withConstraints(buildAddress(field), field, options);
        break;
    case 'geolocation':
        schema = withConstraints(buildGeolocation(field), field, options);
        break;
    case 'reference':
    case 'reference[]':
        schema = withConstraints(buildDegraded(field), field, options);
        break;
    default:
        schema = withConstraints(buildDegraded(field), field, options);
        break;
    }

    if (options?.extend) {
        return options.extend(schema);
    }
    return schema;
}
