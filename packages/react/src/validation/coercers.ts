// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Pure value-coercion helpers used by per-type renderers (display + input)
// and by the validator compiler. No React import; no DOM access.

/**
 * The one place a value of unknown shape becomes text for a renderer or an input.
 *
 * Anything that is not a primitive becomes JSON, never `String(obj)`. `[object Object]` in a
 * form field or a filter chip is a customer-facing claim about a value nobody could read — the
 * same failure the plan decoder refuses when it separates "excluded" from "unreadable" — and it
 * is unrecoverable: the reader cannot tell which object it was. An ARRAY keeps the comma join
 * `String` gave it, which is what the filter chips already render, with each ELEMENT taken
 * through this same function so a nested object cannot slip through the join.
 *
 * The branches are positive tests on the primitives rather than a negative test for `object`:
 * once `null`/`undefined` are out, the remaining type is `{}`, and `{}` is not narrowed by
 * `typeof x === 'object'` — it already contains the primitives.
 */
export function stringFromInput(raw: unknown): string {
    if (raw === null || raw === undefined) return '';
    if (typeof raw === 'string') return raw;
    if (typeof raw === 'number' || typeof raw === 'boolean' || typeof raw === 'bigint') return String(raw);
    if (Array.isArray(raw)) return raw.map((item) => stringFromInput(item)).join(',');
    return JSON.stringify(raw) ?? '';
}

export function numberFromInput(raw: unknown): number | undefined {
    if (raw === null || raw === undefined) return undefined;
    if (typeof raw === 'number') {
        return Number.isFinite(raw) ? raw : undefined;
    }
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (trimmed === '') return undefined;
        const parsed = Number(trimmed);
        return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
}

export function dateFromInput(raw: unknown): Date | undefined {
    if (raw === null || raw === undefined) return undefined;
    if (raw instanceof Date) {
        return Number.isNaN(raw.getTime()) ? undefined : raw;
    }
    if (typeof raw === 'string') {
        if (raw === '') return undefined;
        const parsed = new Date(raw);
        return Number.isNaN(parsed.getTime()) ? undefined : parsed;
    }
    if (typeof raw === 'number') {
        const parsed = new Date(raw);
        return Number.isNaN(parsed.getTime()) ? undefined : parsed;
    }
    return undefined;
}

/**
 * A stored JSON object, COPIED — unknown keys included. The one reader of "is this value an object
 * I can edit part of" for the structured primitives (`address`, `geolocation`).
 *
 * Rebuilding from a type's declared keys would be shorter and would silently drop anything else a
 * writer had put there; an edit to one part of a value is not a decision about the rest of it. A
 * non-object answers `{}`: the write boundary refuses it either way, and the boxes then offer a
 * fresh value rather than fragments of whatever was there. An ARRAY is not one of these objects —
 * every structured field type in the vocabulary is keyed.
 */
export function objectFromInput(raw: unknown): Record<string, unknown> {
    return raw !== null && typeof raw === 'object' && !Array.isArray(raw)
        ? { ...(raw as Record<string, unknown>) }
        : {};
}

export function isEmpty(raw: unknown): boolean {
    if (raw === null || raw === undefined) return true;
    if (typeof raw === 'string' && raw === '') return true;
    if (Array.isArray(raw) && raw.length === 0) return true;
    return false;
}

/**
 * A zoneless time-of-day, broken into its parts.
 *
 * `milliseconds` is 0 when the text carried no fraction, so one clock time has one parsed
 * shape — `09:00:00` and `09:00:00.000` are the same `TimeOfDay`.
 */
export interface TimeOfDay {
    readonly hours: number;
    readonly minutes: number;
    readonly seconds: number;
    readonly milliseconds: number;
}

/** Shape only. The range is guarded below: this alone accepts `24:00:00` and `09:99:99`. */
const TIME_OF_DAY_RE = /^(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/;

/**
 * `HH:mm:ss[.fff≤3]` → its parts, or `undefined` when the value is not a time-of-day.
 *
 * ONE spelling of the format for this package. The validator (`buildTime`) and the `time` input
 * both ask this function, so the box cannot accept a value its own validator rejects — which is
 * the defect that put `time` in the degraded fallback in the first place. The server
 * (`field-types/types/time.ts`) is authoritative and canonicalizes fractional width.
 */
export function timeOfDayFromInput(raw: unknown): TimeOfDay | undefined {
    if (typeof raw !== 'string') return undefined;
    const m = TIME_OF_DAY_RE.exec(raw);
    if (!m) return undefined;
    const hours = Number(m[1]);
    const minutes = Number(m[2]);
    const seconds = Number(m[3]);
    if (hours > 23 || minutes > 59 || seconds > 59) return undefined;
    // `.5` is 500ms, not 5 — a fraction is right-padded to milliseconds, never read as an integer.
    return {
        hours,
        minutes,
        seconds,
        milliseconds: m[4] === undefined ? 0 : Number(m[4].padEnd(3, '0')),
    };
}

/** A pure-calendar ISO-8601 span, broken into its components. One global `negative` sign. */
export interface CalendarPeriod {
    readonly negative: boolean;
    readonly years: number;
    readonly months: number;
    readonly weeks: number;
    readonly days: number;
}

/**
 * The `period` shape (NG-B), component by component. Mirrors `STRICT_PERIOD_RE` in
 * `@zarel-ai/core` — which this package cannot import (spec-036 FR-001) — including the
 * `(?=\d)` lookahead that forbids a bare `P`, and the fixed Y→M→W→D order.
 */
const PERIOD_RE = /^(-?)P(?=\d)(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$/;

/**
 * `P[n]Y[n]M[n]W[n]D` → its components, or `undefined` when the value is not a calendar period.
 * The other half of {@link timeOfDayFromInput}'s argument: the validator and the `period` input
 * read the format from here, and {@link periodText} writes it back.
 */
export function periodFromInput(raw: unknown): CalendarPeriod | undefined {
    if (typeof raw !== 'string') return undefined;
    const m = PERIOD_RE.exec(raw);
    if (!m) return undefined;
    return {
        negative: m[1] === '-',
        years: m[2] === undefined ? 0 : Number(m[2]),
        months: m[3] === undefined ? 0 : Number(m[3]),
        weeks: m[4] === undefined ? 0 : Number(m[4]),
        days: m[5] === undefined ? 0 : Number(m[5]),
    };
}

/**
 * The components back to `P[n]Y[n]M[n]W[n]D`, or `undefined` when every one is zero — which is
 * NOT `P0D`: an emptied period field is a cleared field, and emitting a span of zero would write
 * a value the user did not enter. A zero component is omitted; an all-zero period has no
 * spelling here, which is the same answer every other input gives for "empty".
 *
 * Round-trips with {@link periodFromInput} for every period this can write.
 */
export function periodText(period: CalendarPeriod): string | undefined {
    const body = [
        [period.years, 'Y'],
        [period.months, 'M'],
        [period.weeks, 'W'],
        [period.days, 'D'],
    ] as const;
    const parts = body.filter(([n]) => n > 0).map(([n, suffix]) => `${n}${suffix}`);
    if (parts.length === 0) return undefined;
    return `${period.negative ? '-' : ''}P${parts.join('')}`;
}
