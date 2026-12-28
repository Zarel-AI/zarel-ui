// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
// A `datetime` carries a meaningful instant (date + time-of-day), so the
// calendar-only DatePicker used for `date` is not enough. Before this component
// the type had no entry in `selectInputRenderer` and fell through to
// DegradedInput's final fallback — a bare `<Input type="text">` with no picker
// and, because `datetime` was not in DEGRADED_FIELD_TYPES, not even the dev-mode
// fallback badge. Users typed raw ISO strings into an unhinted text box.
//
// Built on the existing required `Input` primitive with `type="datetime-local"`
// rather than a new `DateTimePicker` primitive: every adopter gets a real picker
// immediately, with no addition to the Primitives contract (18 required fields)
// and no adopter migration.
//
// TIMEZONE: `datetime-local` is inherently the BROWSER's local zone, while
// DateDisplay renders through the host-injected `useI18n().timeZone`. When a host
// overrides that to something other than the viewer's own zone, the value shown
// while editing and the value shown after saving are the same instant displayed
// in two different zones. Honoring an arbitrary display zone in the input needs a
// full custom picker, which the Primitives contract deliberately delegates to
// adopters. The instant on the wire is correct either way.

import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { dateFromInput } from '../../validation/coercers.js';
import type { PerTypeInputProps } from './shared.js';

/**
 * Strip an RFC 9557 named-zone suffix (`2026-03-18T14:30:00-04:00[America/New_York]`)
 * that `new Date()` cannot parse. Mirrors `buildDatetime` in compile-field-validator.
 */
function stripZoneTag(value: unknown): unknown {
    return typeof value === 'string' ? value.replace(/\[[^\]]+\]$/, '') : value;
}

/** Render an instant as the `YYYY-MM-DDTHH:mm` local wall time the input expects. */
function toLocalInputValue(date: Date): string {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
        + `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function DateTimeInput(props: PerTypeInputProps): JSX.Element {
    const { Input } = usePrimitives();
    const { id, value, onChange, disabled, className } = props;
    const current = dateFromInput(stripZoneTag(value));

    return (
        <Input
            id={id}
            type="datetime-local"
            value={current ? toLocalInputValue(current) : ''}
            onChange={(e) => {
                const raw = e.target.value;
                // The browser gives local wall time; `new Date(raw)` reads it as local
                // and yields the right instant. Emitting a Date matches DateInput, and
                // the submit path serializes it to an ISO instant via JSON.
                onChange(raw === '' ? undefined : new Date(raw));
            }}
            disabled={disabled}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
            className={cn(className)}
        />
    );
}
