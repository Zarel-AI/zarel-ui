// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
// `time` — a zoneless wall-clock time-of-day (ADR-0122 NG-D), first-class instead of the degraded
// fallback.
//
// What it fell through to was a bare `<Input type="text">`, while `buildTime` in
// `../../validation/compile-field-validator` demands `HH:mm:ss[.fff]` and range-guards the parts.
// So every natural spelling a person types into an unhinted box — `9am`, `09:00`, `9:00:00` — was
// refused by the form's own validator, and the box that produced it said nothing beforehand.
//
// Built on the required `Input` primitive with `type="time"`, the way `datetime` was built on
// `type="datetime-local"`: every adopter gets a real picker with no addition to the 18-field
// Primitives contract. `step` is what makes the control offer sub-minute parts — without it a
// browser hands back `HH:mm`, which is not a storable `time` — and it is DERIVED from the value's
// own precision. A fixed `step="1"` offered seconds and nothing finer, so a stored
// `09:30:00.500` (the server's canonical form for a fractional time) was `stepMismatch`-invalid in
// the control AND lost its half-second to the first edit. A field whose stored value carries no
// fraction keeps the plain seconds control: this preserves precision, it does not invent it.

import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { stringFromInput, timeOfDayFromInput } from '../../validation/coercers.js';
import { EM_DASH, formatTimeOfDay } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

/** A browser that offers minutes only — `step` unsupported, or a user agent that ignores it. */
const HOURS_MINUTES_RE = /^\d{2}:\d{2}$/;

/**
 * What the user typed, as a storable `time`.
 *
 * `HH:mm` gains `:00` — the seconds the control did not offer, not a value the user withheld. A
 * value this cannot recognize is passed through UNCHANGED rather than dropped, so the validator
 * says what is wrong with it where the user can read it; silently emitting `undefined` would show
 * an empty field and no error.
 */
export function timeFromControl(raw: string): string | undefined {
    if (raw === '') return undefined;
    if (HOURS_MINUTES_RE.test(raw)) return `${raw}:00`;
    return raw;
}

export function TimeDisplay({ value, className }: PerTypeDisplayProps): JSX.Element {
    const { locale } = useI18n();
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    const time = timeOfDayFromInput(value);
    if (time === undefined) {
        // PRESENT but not a time-of-day — a seed, an import, or any writer that bypassed the write
        // boundary. Rendered raw for the reason `CurrencyDisplay` renders a bare amount: an
        // em-dash for both "no value" and "a value in the wrong shape" hides the state that most
        // needs to be seen.
        return <span className={className}>{stringFromInput(value)}</span>;
    }
    return <span className={className}>{formatTimeOfDay(time, { locale })}</span>;
}

export function TimeInput(props: PerTypeInputProps): JSX.Element {
    const { Input } = usePrimitives();
    const { id, value, onChange, disabled, className } = props;
    const time = timeOfDayFromInput(value);
    // The control's own format, not the localized one: `type="time"` parses `HH:mm:ss[.fff]`, and a
    // value it cannot parse is blanked by the browser rather than shown wrong.
    const current = time === undefined ? '' : stringFromInput(value);

    return (
        <Input
            id={id}
            type="time"
            step={time !== undefined && time.milliseconds !== 0 ? '0.001' : '1'}
            value={current}
            onChange={(event) => onChange(timeFromControl(event.target.value))}
            disabled={disabled}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
            className={cn(className)}
        />
    );
}
