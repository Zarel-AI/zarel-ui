// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Locale-aware relative-time formatter. Used by `<TransitionTimeline>` and any
 * future chrome surface that needs to render a past timestamp like "5 minutes
 * ago". Past tense is enforced by negating the magnitude.
 */

export function formatRelativeTime(
    value: number,
    unit: 'second' | 'minute' | 'hour' | 'day',
    locale: string,
): string {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    return rtf.format(-Math.abs(value), unit);
}
