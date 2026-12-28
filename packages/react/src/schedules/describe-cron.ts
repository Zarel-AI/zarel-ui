// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A cron expression said in words, in the reader's language.
 *
 * The grammar is the contract's `schedules:` cron: five fields (minute, hour, day-of-month, month,
 * day-of-week), each `*`, a number, a range `a-b`, a list `a,b` or a step `*\/n` / `a-b/n`, Sunday as `0`.
 * Whether a field narrows is read from the values it admits, never from its first character: `*\/3` in the
 * month field fires in four months. Day-of-month and day-of-week combine as the clock combines them
 * (`cronFiresOnDay`, contract-model): when NEITHER starts with `*` a day fires if EITHER matches, otherwise
 * it must match BOTH. A cadence with no plain true sentence reads `null`, and the expression is shown as
 * written. This reads the text and decides nothing about when a slot falls: the next slots of a schedule
 * are what the runtime answers.
 *
 * Words for the shape of the cadence come from the message catalog (`schedules.cron.*`); the names of
 * weekdays and months and the way a list is joined come from `Intl` in the reader's locale, so a language
 * the catalog does not carry still reads its own days.
 */
import type { LibraryI18n } from '../i18n/use-i18n.js';

type T = LibraryI18n['t'];

interface Field {
    readonly values: readonly number[];
    /** The field's text starts with `*`: the clock combines the two day fields by it (see `describeCron`). */
    readonly star: boolean;
    /** The text was one step over the whole range (a star, a slash, a number). */
    readonly step: number | null;
    /** How many values the whole range holds: the field narrows only if it admits fewer. */
    readonly size: number;
}

const RANGES = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]] as const;
const NUMBER = /^\d+$/;

function parseField(text: string, [min, max]: readonly [number, number]): Field | null {
    const values = new Set<number>();
    let whole: number | null = null;
    for (const element of text.split(',')) {
        const [range, stepText, ...rest] = element.split('/');
        if (range === undefined || range === '' || rest.length > 0) return null;
        if (stepText !== undefined && (!NUMBER.test(stepText) || Number(stepText) < 1)) return null;
        const step = stepText === undefined ? 1 : Number(stepText);
        let from: number;
        let to: number;
        if (range === '*') {
            from = min;
            to = max;
            if (stepText !== undefined && !text.includes(',')) whole = step;
        } else {
            const bounds = range.split('-');
            // A step needs a range or `*`, as `parseCron` holds it: `9/6` is outside the grammar.
            if (bounds.length > 2 || !bounds.every((b) => NUMBER.test(b)) || (stepText !== undefined && bounds.length === 1)) return null;
            from = Number(bounds[0]);
            to = bounds.length === 2 ? Number(bounds[1]) : from;
        }
        if (from < min || to > max || from > to) return null;
        for (let v = from; v <= to; v += step) values.add(v);
    }
    return { values: [...values].sort((a, b) => a - b), star: text.startsWith('*'), step: whole, size: max - min + 1 };
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** A reference week and year: 2023-01-01 is a Sunday, so weekday `d` is day `1 + d` of January 2023. */
const weekdayName = (locale: string, d: number): string =>
    new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + d)));
const monthName = (locale: string, m: number): string =>
    new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, m - 1, 1)));
const listOf = (locale: string, items: readonly string[]): string =>
    new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

/** A run of at least three consecutive values: the first and the last, to be said as a range. */
function runOf(values: readonly number[]): readonly [number, number] | null {
    const first = values[0];
    const last = values[values.length - 1];
    return first !== undefined && last !== undefined && values.length >= 3 && last - first === values.length - 1 ? [first, last] : null;
}

const narrows = (f: Field): boolean => f.values.length < f.size;

/** A step is a cadence only if it divides the range: `*\/45` minutes is not "every 45 minutes". */
const evenStep = (f: Field): number | null => (f.step !== null && f.step < f.size && f.size % f.step === 0 ? f.step : null);

interface When {
    readonly text: string;
    /** The sentence already says "every …", so it does not also say "every day". */
    readonly repeats: boolean;
}

function whenOf(t: T, locale: string, minute: Field, hour: Field): When | null {
    const minutes = listOf(locale, minute.values.map(String));
    const many = minute.values.length > 1;
    if (!narrows(hour)) {
        if (!narrows(minute)) return { text: t('schedules.cron.everyMinute'), repeats: true };
        const every = evenStep(minute);
        if (every !== null) return { text: t('schedules.cron.everyMinutes', { n: every }), repeats: true };
        // A step that does not divide the hour has no cadence: its minutes are said only when they are few.
        if (minute.step !== null && minute.values.length > 4) return null;
        return { text: many ? t('schedules.cron.hourlyMany', { minutes }) : t('schedules.cron.hourly', { minutes }), repeats: true };
    }
    if (!narrows(minute)) return null;
    const every = evenStep(hour);
    if (every !== null && minute.values.length <= 4) {
        const text = many ? t('schedules.cron.hourlyStepMany', { n: every, minutes }) : t('schedules.cron.hourlyStep', { n: every, minutes });
        return { text, repeats: true };
    }
    if (minute.values.length * hour.values.length <= 8) {
        const times = hour.values.flatMap((h) => minute.values.map((m) => `${pad(h)}:${pad(m)}`));
        return { text: t('schedules.cron.at', { times: listOf(locale, times) }), repeats: false };
    }
    return null;
}

/**
 * The cron in words, or `null` for an expression this reader does not say (outside the grammar, or a
 * cadence with no plain sentence): show the expression itself then.
 */
export function describeCron(t: T, locale: string, cron: string): string | null {
    const parts = cron.trim().split(/\s+/);
    if (parts.length !== 5) return null;
    const [minute, hour, dom, month, dow] = parts.map((p, i) => parseField(p, RANGES[i] as readonly [number, number]));
    if (!minute || !hour || !dom || !month || !dow) return null;

    const when = whenOf(t, locale, minute, hour);
    if (when === null) return null;

    const dayList = dom.values.map(String);
    const dateNames = { days: listOf(locale, dayList) };
    const dates = dayList.length === 1 ? t('schedules.cron.onDate', dateNames) : t('schedules.cron.onDates', dateNames);
    const weekdays = runOf(dow.values);
    const days = weekdays !== null
        ? t('schedules.cron.range', { from: weekdayName(locale, weekdays[0]), to: weekdayName(locale, weekdays[1]) })
        : t('schedules.cron.onDays', { days: listOf(locale, dow.values.map((d) => weekdayName(locale, d))) });
    const months = runOf(month.values);
    const inMonths = !narrows(month) ? null : months !== null
        ? t('schedules.cron.range', { from: monthName(locale, months[0]), to: monthName(locale, months[1]) })
        : t('schedules.cron.inMonths', { months: listOf(locale, month.values.map((m) => monthName(locale, m))) });

    // The clock's rule: both day fields without a leading `*` → a day fires if EITHER matches; else BOTH.
    let day: string | null;
    if (!dom.star && !dow.star) {
        // A field admitting every value makes the day match always, whatever the other says.
        day = !narrows(dom) || !narrows(dow) ? null : t('schedules.cron.either', { dates, days });
    } else if (narrows(dom) && narrows(dow)) {
        return null; // "on the Mondays that fall on an odd date": no plain sentence
    } else if (dom.star && narrows(dom) && dom.values.length > 8) {
        return null; // a step over the dates: a list of sixteen days is not a plain sentence
    } else {
        day = narrows(dom) ? dates : narrows(dow) ? days : null;
    }
    const clauses = [day ?? (when.repeats ? null : t('schedules.cron.everyDay')), inMonths].filter((c): c is string => c !== null);
    return [when.text, ...clauses].join(', ');
}
