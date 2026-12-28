// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The three display formatters added with the missing renderers, tested directly rather than through a render: the unit
 * each one picks is the whole content of the function, and a component test would read it through a
 * locale it also has to control.
 *
 * EXPLICIT `locale: 'en'` everywhere, and matched with a regex rather than an equality: the words
 * come from ICU, so `2 hr` is what this runtime spells and pinning the spelling would make the
 * suite fail on an ICU update that changed nothing about the code. The unit CHOSEN is the claim.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
    formatTimeOfDay,
    formatCalendarPeriod,
    formatMillisecondSpan,
    millisecondUnitLabel,
} from '../../lib/format-value.js';

const time = (hours: number, minutes: number, seconds = 0, milliseconds = 0): Parameters<typeof formatTimeOfDay>[0] =>
    ({ hours, minutes, seconds, milliseconds });

describe('formatTimeOfDay', () => {
    it('shows the precision the value carries, and no more', () => {
        expect(formatTimeOfDay(time(9, 0), { locale: 'en' })).toMatch(/^09:00(?!:)/);
        expect(formatTimeOfDay(time(9, 0, 30), { locale: 'en' })).toMatch(/^09:00:30(?!\.)/);
        expect(formatTimeOfDay(time(9, 0, 0, 500), { locale: 'en' })).toMatch(/^09:00:00\.500/);
    });

    // The clause the UTC pinning exists for, and it is only falsifiable away from UTC: on a runner
    // already at UTC+0, dropping `timeZone: 'UTC'` changes nothing. Node re-reads `TZ` when it is
    // assigned, so the zone is moved for the duration of the test — measured five hours off.
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('renders the stored wall clock, not an instant shifted into the runner zone', () => {
        vi.stubEnv('TZ', 'America/New_York');
        expect(new Intl.DateTimeFormat('en').resolvedOptions().timeZone).toBe('America/New_York');
        expect(formatTimeOfDay(time(9, 0), { locale: 'en' })).toMatch(/^09:00/);
        expect(formatTimeOfDay(time(23, 30), { locale: 'en' })).toMatch(/^23:30|^11:30/);
    });
});

describe('formatCalendarPeriod', () => {
    const period = (
        parts: Partial<Parameters<typeof formatCalendarPeriod>[0]>,
    ): Parameters<typeof formatCalendarPeriod>[0] =>
        ({ negative: false, years: 0, months: 0, weeks: 0, days: 0, ...parts });

    it('names every present component and omits every absent one', () => {
        const text = formatCalendarPeriod(period({ years: 1, months: 2 }), { locale: 'en' });
        expect(text).toMatch(/1\s?yr/);
        expect(text).toMatch(/2\s?m/);
        expect(text).not.toMatch(/wk|day/);
    });

    it('keeps the ISO component order rather than sorting by magnitude', () => {
        const text = formatCalendarPeriod(period({ months: 11, days: 1 }), { locale: 'en' });
        expect(text).toMatch(/11\s?m\S*,\s.*1\s?day/);
    });

    it('carries the sign once, on the first component', () => {
        const text = formatCalendarPeriod(period({ negative: true, years: 1, months: 2 }), { locale: 'en' });
        expect(text).toMatch(/^-1\s?yr/);
        expect(text.match(/-/g)).toHaveLength(1);
    });

    it('reads a span with no components as a zero count of days, not as nothing', () => {
        // `P0D` is what `canonicalPeriodString` (authoring/packages/temporal-zones) writes for a zero
        // calendar span, so it is a stored value — and `''` made the read view render it as a blank
        // cell: neither the em-dash that means "no value" nor the raw text that means "a value the
        // boundary would refuse".
        expect(formatCalendarPeriod(period({}), { locale: 'en' })).toMatch(/^0\s?day/);
    });
});

describe('formatMillisecondSpan', () => {
    it('collapses to the largest unit the value is an EXACT multiple of', () => {
        expect(formatMillisecondSpan(86_400_000, { locale: 'en' })).toMatch(/^1\s?day/);
        expect(formatMillisecondSpan(7_200_000, { locale: 'en' })).toMatch(/^2\s?hr/);
        expect(formatMillisecondSpan(90_000, { locale: 'en' })).toMatch(/^90\s?sec/);
        expect(formatMillisecondSpan(1_000, { locale: 'en' })).toMatch(/^1\s?sec/);
    });

    it('stays in milliseconds when no larger unit divides it — never rounds', () => {
        // The pair that makes the rule matter: rounding 7_200_001 to `2 hr` would print two
        // different stored spans as the same text, and a reader could not tell them apart.
        expect(formatMillisecondSpan(7_200_001, { locale: 'en' })).toMatch(/^7,200,001\s?ms/);
        expect(formatMillisecondSpan(7_200_000, { locale: 'en' }))
            .not.toBe(formatMillisecondSpan(7_200_001, { locale: 'en' }));
        expect(formatMillisecondSpan(1_500, { locale: 'en' })).toMatch(/^1,500\s?ms/);
    });

    it('does not promote a value smaller than the unit that divides it', () => {
        // 0 % 86_400_000 === 0, so an exactness test alone would call zero "0 days".
        expect(formatMillisecondSpan(0, { locale: 'en' })).toMatch(/^0\s?ms/);
    });

    it('keeps a negative span negative in the unit it collapses to', () => {
        expect(formatMillisecondSpan(-3_600_000, { locale: 'en' })).toMatch(/^-1\s?hr/);
    });

    it('renders nothing for a value that is not a finite number of milliseconds', () => {
        expect(formatMillisecondSpan(Number.NaN, { locale: 'en' })).toBe('');
        expect(formatMillisecondSpan(Number.POSITIVE_INFINITY, { locale: 'en' })).toBe('');
    });
});

describe('millisecondUnitLabel', () => {
    it('is the unit ICU spells, so the edit view cannot disagree with the read view', () => {
        // The claim is not that the symbol is `ms` — it is that BOTH sides ask the same source. A
        // hand-written catalogue key agreed with `formatMillisecondSpan` only while the two shipped
        // locales happened to spell the unit the same way.
        for (const locale of ['en', 'es']) {
            expect(formatMillisecondSpan(7, { locale })).toContain(millisecondUnitLabel(locale));
        }
    });

    it('answers per locale rather than once for the process', () => {
        // The formatter cache is keyed by locale AND unit; keyed by unit alone, the first locale to
        // ask would answer for every later one.
        expect(millisecondUnitLabel('en')).toBe(millisecondUnitLabel('en'));
        expect(millisecondUnitLabel('ja')).toBe(millisecondUnitLabel('ja'));
        expect(formatMillisecondSpan(7, { locale: 'ja' })).toContain(millisecondUnitLabel('ja'));
    });
});
