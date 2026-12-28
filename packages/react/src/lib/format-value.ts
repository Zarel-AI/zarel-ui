// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Display-formatting helpers wrapping the `Intl` API.
// Pure functions; no React.

// The parsed shapes come from `validation/coercers`, which is where the two formats are READ. A
// formatter that re-declared them structurally would drift from its parser with no compile error at
// either end — two copies of a format, which is the thing removed one layer down. Type-only,
// so nothing is imported at runtime.
import type { TimeOfDay, CalendarPeriod } from '../validation/coercers.js';

export function formatNumber(value: number | undefined | null): string {
    if (value === null || value === undefined) return '';
    if (!Number.isFinite(value)) return '';
    return new Intl.NumberFormat().format(value);
}

function toDate(value: Date | string | number | undefined | null): Date | null {
    if (value === null || value === undefined) return null;
    let date: Date;
    if (value instanceof Date) {
        date = value;
    } else if (typeof value === 'string') {
        if (value === '') return null;
        date = new Date(value);
    } else {
        date = new Date(value);
    }
    return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Format a calendar date (no time-of-day). Rendered in UTC so the calendar day
 * is preserved regardless of the viewer's timezone — a date-only value carries
 * no meaningful instant, and formatting midnight-UTC in a negative-offset zone
 * would otherwise show the previous day.
 */
export function formatDate(
    value: Date | string | number | undefined | null,
    opts?: { locale?: string },
): string {
    const date = toDate(value);
    if (!date) return '';
    return new Intl.DateTimeFormat(opts?.locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}

/**
 * Format an instant (date + time-of-day) in the viewer's timezone. When
 * `timeZone` is omitted the runtime default zone is used — in a browser that
 * is the user's local zone, which is the desired behavior. Hosts may inject an
 * explicit zone (e.g. an org-wide timezone) through the i18n context.
 */
export function formatDateTime(
    value: Date | string | number | undefined | null,
    opts?: { locale?: string; timeZone?: string },
): string {
    const date = toDate(value);
    if (!date) return '';
    return new Intl.DateTimeFormat(opts?.locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        ...(opts?.timeZone ? { timeZone: opts.timeZone } : {}),
    }).format(date);
}

/**
 * A zoneless time-of-day, localized. Built on a UTC instant of the epoch day and formatted in UTC
 * so the wall-clock time the record stores is the wall-clock time shown — a `time` carries no
 * instant, so shifting it into the viewer's zone would change the value.
 *
 * The precision shown is the precision stored: seconds appear only when they are not zero, and the
 * fraction only when it is not zero. `09:00:00` reads as a nine-o'clock opening time rather than as
 * a stopwatch reading, and `09:00:00.500` does not lose its half-second.
 */
export function formatTimeOfDay(time: TimeOfDay, opts?: { locale?: string }): string {
    const instant = new Date(Date.UTC(1970, 0, 1, time.hours, time.minutes, time.seconds, time.milliseconds));
    return new Intl.DateTimeFormat(opts?.locale, {
        timeZone: 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        ...(time.seconds !== 0 || time.milliseconds !== 0 ? { second: '2-digit' } : {}),
        ...(time.milliseconds !== 0 ? { fractionalSecondDigits: 3 } : {}),
    }).format(instant);
}

/**
 * A calendar span as localized unit text — `P1Y2M` as `1 yr, 2 mths` — component by component,
 * because a calendar span has no total order and therefore no single unit to collapse into
 * (a month is not 30 days).
 *
 * `Intl` sanctions `year`/`month`/`week`/`day` as units, so the words are translated by the
 * platform rather than by a message catalogue this package would have to carry in every locale.
 * The sign rides on the FIRST component: a negative span is `-1 yr, 2 mths`, one minus for the
 * whole period, which is how the stored `-P1Y2M` spells it.
 *
 * A span with NO component is the stored `P0D` — what the platform's own canonicalizer writes for a
 * zero calendar span (`canonicalPeriodString`) — and it reads as
 * a zero count of days. Answering `''` here made the read view render a legitimate stored value as
 * a blank cell, which is neither the em-dash that means "no value" nor the raw text that means
 * "a value the boundary would refuse".
 */
export function formatCalendarPeriod(period: CalendarPeriod, opts?: { locale?: string }): string {
    const components = [
        [period.years, 'year'],
        [period.months, 'month'],
        [period.weeks, 'week'],
        [period.days, 'day'],
    ] as const;
    const present = components.filter(([n]) => n > 0);
    if (present.length === 0) {
        return unitFormatter('day', opts?.locale).format(0);
    }
    return present
        .map(([n, unit], index) => unitFormatter(unit, opts?.locale)
            .format(period.negative && index === 0 ? -n : n))
        .join(', ');
}

/**
 * The `Intl.NumberFormat` for one unit in one locale, built once.
 *
 * `Intl` constructors are the expensive part of formatting, and `formatCalendarPeriod` needs one PER
 * COMPONENT — four for a `P1Y2M3W4D`, on every cell of every row of a list. The cache is keyed by
 * exactly what decides the output. (The `Intl.DateTimeFormat` in `formatDate`/`formatDateTime` and
 * the plain `NumberFormat` in `formatNumber` are still per call; they predate this and changing them
 * is not this file's business today.)
 */
const unitFormatters = new Map<string, Intl.NumberFormat>();
function unitFormatter(unit: string, locale: string | undefined): Intl.NumberFormat {
    const key = `${locale ?? ''}\u0000${unit}`;
    const cached = unitFormatters.get(key);
    if (cached !== undefined) return cached;
    const created = new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' });
    unitFormatters.set(key, created);
    return created;
}

/** Milliseconds per unit, largest first — the order {@link formatMillisecondSpan} searches. */
const MS_PER_UNIT = [
    ['day', 86_400_000],
    ['hour', 3_600_000],
    ['minute', 60_000],
    ['second', 1_000],
] as const;

/**
 * A `duration` — milliseconds — as localized unit text.
 *
 * The unit shown is the largest one the value is an EXACT multiple of, so 7_200_000 reads as
 * `2 hr` and 7_200_001 stays `7,200,001 ms`. Exactness is the whole rule: rounding a span to
 * `2 hr` would show two different stored values as the same text, and a reader comparing two
 * records could not tell them apart.
 */
export function formatMillisecondSpan(ms: number, opts?: { locale?: string }): string {
    if (!Number.isFinite(ms)) return '';
    const [unit, size] = MS_PER_UNIT.find(([, n]) => ms % n === 0 && Math.abs(ms) >= n)
        ?? (['millisecond', 1] as const);
    return unitFormatter(unit, opts?.locale).format(ms / size);
}

/**
 * The unit SYMBOL for milliseconds — `ms` in English and Spanish, whatever ICU says elsewhere.
 *
 * From `Intl`, not from a message catalogue, because `formatMillisecondSpan` renders the same unit
 * through `Intl` on the read side: a hand-written `forms.duration.unit` agreed with it only for as
 * long as the two locales this package ships happen to spell it the same way, and a third locale (or
 * an ICU data update) would have made the edit view and the read view of one field disagree.
 */
export function millisecondUnitLabel(locale?: string): string {
    const unit = unitFormatter('millisecond', locale).formatToParts(0).find((part) => part.type === 'unit');
    // `formatToParts` of a unit-styled format always carries a `unit` part; the fallback is what the
    // type of `find` requires, not a case this can reach.
    return unit?.value ?? 'ms';
}

export const EM_DASH = '—';
