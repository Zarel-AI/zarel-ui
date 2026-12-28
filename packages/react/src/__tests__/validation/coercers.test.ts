// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import {
    stringFromInput,
    numberFromInput,
    dateFromInput,
    isEmpty,
    timeOfDayFromInput,
    periodFromInput,
    periodText,
} from '../../validation/coercers.js';

describe('coercers.stringFromInput', () => {
    it('returns "" for null/undefined', () => {
        expect(stringFromInput(null)).toBe('');
        expect(stringFromInput(undefined)).toBe('');
    });
    it('coerces non-string primitives to string', () => {
        expect(stringFromInput(42)).toBe('42');
        expect(stringFromInput(true)).toBe('true');
    });
});

describe('coercers.numberFromInput', () => {
    it('returns undefined for null/undefined', () => {
        expect(numberFromInput(null)).toBeUndefined();
        expect(numberFromInput(undefined)).toBeUndefined();
    });
    it('returns undefined for empty string', () => {
        expect(numberFromInput('')).toBeUndefined();
        expect(numberFromInput('   ')).toBeUndefined();
    });
    it('returns undefined for NaN-yielding strings', () => {
        expect(numberFromInput('abc')).toBeUndefined();
        expect(numberFromInput('NaN')).toBeUndefined();
    });
    it('returns undefined for non-finite numbers', () => {
        expect(numberFromInput(Number.POSITIVE_INFINITY)).toBeUndefined();
        expect(numberFromInput(Number.NaN)).toBeUndefined();
    });
    it('parses numeric strings', () => {
        expect(numberFromInput('42')).toBe(42);
        expect(numberFromInput('3.14')).toBe(3.14);
        expect(numberFromInput('-7')).toBe(-7);
    });
    it('passes through finite numbers', () => {
        expect(numberFromInput(0)).toBe(0);
        expect(numberFromInput(42)).toBe(42);
    });
});

describe('coercers.dateFromInput', () => {
    it('returns undefined for null/undefined/empty', () => {
        expect(dateFromInput(null)).toBeUndefined();
        expect(dateFromInput(undefined)).toBeUndefined();
        expect(dateFromInput('')).toBeUndefined();
    });
    it('returns undefined for an Invalid Date instance', () => {
        const invalid = new Date('not-a-date');
        expect(dateFromInput(invalid)).toBeUndefined();
    });
    it('returns undefined for a string that does not parse', () => {
        expect(dateFromInput('not-a-date')).toBeUndefined();
    });
    it('parses ISO strings to Date', () => {
        const parsed = dateFromInput('2026-04-01T00:00:00Z');
        expect(parsed).toBeInstanceOf(Date);
        expect((parsed as Date).toISOString().slice(0, 10)).toBe('2026-04-01');
    });
    it('passes valid Date instances through', () => {
        const d = new Date('2026-04-01T00:00:00Z');
        expect(dateFromInput(d)).toBe(d);
    });
});

describe('coercers.isEmpty', () => {
    it('true for null/undefined/empty string/empty array', () => {
        expect(isEmpty(null)).toBe(true);
        expect(isEmpty(undefined)).toBe(true);
        expect(isEmpty('')).toBe(true);
        expect(isEmpty([])).toBe(true);
    });
    it('false for non-empty values', () => {
        expect(isEmpty('a')).toBe(false);
        expect(isEmpty(0)).toBe(false);
        expect(isEmpty(false)).toBe(false);
        expect(isEmpty([1])).toBe(false);
    });
});

/*
 * The two format parsers moved here, so the `time` and `period` INPUTS and the validator that
 * judges what they emit read one definition of each format instead of two.
 */

describe('coercers.timeOfDayFromInput', () => {
    it('parses the storable forms, with and without a fraction', () => {
        expect(timeOfDayFromInput('09:00:00')).toEqual({ hours: 9, minutes: 0, seconds: 0, milliseconds: 0 });
        expect(timeOfDayFromInput('23:59:59')).toEqual({ hours: 23, minutes: 59, seconds: 59, milliseconds: 0 });
        expect(timeOfDayFromInput('09:00:00.5'))
            .toEqual({ hours: 9, minutes: 0, seconds: 0, milliseconds: 500 });
        expect(timeOfDayFromInput('09:00:00.500'))
            .toEqual({ hours: 9, minutes: 0, seconds: 0, milliseconds: 500 });
    });

    it('range-guards the parts — the shape alone accepts a clock that does not exist', () => {
        expect(timeOfDayFromInput('24:00:00')).toBeUndefined();
        expect(timeOfDayFromInput('09:60:00')).toBeUndefined();
        expect(timeOfDayFromInput('09:00:60')).toBeUndefined();
    });

    it('refuses what a text box makes easy and a wall clock is not', () => {
        expect(timeOfDayFromInput('9am')).toBeUndefined();
        expect(timeOfDayFromInput('9:00:00')).toBeUndefined();
        expect(timeOfDayFromInput('09:00')).toBeUndefined();
        expect(timeOfDayFromInput('09:00:00.1234')).toBeUndefined();
        expect(timeOfDayFromInput(' 09:00:00 ')).toBeUndefined();
        expect(timeOfDayFromInput(900)).toBeUndefined();
        expect(timeOfDayFromInput(undefined)).toBeUndefined();
    });
});

describe('coercers.periodFromInput', () => {
    it('parses each component and the whole set', () => {
        expect(periodFromInput('P1Y')).toEqual({ negative: false, years: 1, months: 0, weeks: 0, days: 0 });
        expect(periodFromInput('P1Y2M3W4D')).toEqual({ negative: false, years: 1, months: 2, weeks: 3, days: 4 });
        expect(periodFromInput('-P1D')).toEqual({ negative: true, years: 0, months: 0, weeks: 0, days: 1 });
    });

    it('refuses a span that is not a pure calendar period', () => {
        expect(periodFromInput('P')).toBeUndefined();
        expect(periodFromInput('P1')).toBeUndefined();
        expect(periodFromInput('P1M1Y')).toBeUndefined();
        // A time part is a `duration`, not a `period` (ADR-0122 NG-B).
        expect(periodFromInput('P1DT2H')).toBeUndefined();
        expect(periodFromInput('1 year')).toBeUndefined();
        expect(periodFromInput(1)).toBeUndefined();
    });
});

describe('coercers.periodText', () => {
    const parts = (over: Partial<ReturnType<typeof periodFromInput> & object>): Parameters<typeof periodText>[0] =>
        ({ negative: false, years: 0, months: 0, weeks: 0, days: 0, ...over });

    it('round-trips every period it can write', () => {
        for (const text of ['P1Y', 'P2M', 'P3W', 'P4D', 'P1Y2M3W4D', '-P1Y2M3W4D']) {
            const parsed = periodFromInput(text);
            expect(parsed).toBeDefined();
            expect(periodText(parsed!)).toBe(text);
        }
    });

    it('omits a zero component rather than writing it', () => {
        expect(periodText(parts({ years: 1, days: 2 }))).toBe('P1Y2D');
    });

    it('answers undefined for an all-zero span — a cleared field, not `P0D`', () => {
        expect(periodText(parts({}))).toBeUndefined();
        // Including when the sign is set: there is no negative zero calendar span.
        expect(periodText(parts({ negative: true }))).toBeUndefined();
    });
});
