// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
// `duration` — an elapsed span in MILLISECONDS, number-backed (ADR-0122 D1/D6), first-class
// instead of the degraded fallback.
//
// The sharpest of the five this issue closed: it validated as a number and rendered as text. The
// fallback box emitted `event.target.value`, a STRING, so `duration` behaved exactly like the
// `currency` defect its own comment records — `30` left the form as `"30"` and the write boundary
// answered `expected "number", got "string"`. A number input emits a number, which is the whole
// fix; everything else here is about the UNIT, because a box with no unit is a box that stores
// thirty milliseconds when the user meant thirty minutes.

import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { numberFromInput, stringFromInput } from '../../validation/coercers.js';
import { EM_DASH, formatMillisecondSpan, millisecondUnitLabel } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

export function DurationDisplay({ value, className }: PerTypeDisplayProps): JSX.Element {
    const { locale } = useI18n();
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        // Present and not a number — rendered raw, for the reason `CurrencyDisplay` renders a bare
        // amount: an em-dash would report a wrong-shaped stored value as no value at all.
        return <span className={className}>{stringFromInput(value)}</span>;
    }
    return <span className={className}>{formatMillisecondSpan(value, { locale })}</span>;
}

export function DurationInput(props: PerTypeInputProps): JSX.Element {
    const { Badge, Input } = usePrimitives();
    const { locale } = useI18n();
    const { id, value, onChange, disabled, className } = props;
    const current = typeof value === 'number' && Number.isFinite(value) ? String(value) : '';

    return (
        <div className="flex items-center gap-2">
            <Input
                id={id}
                type="number"
                value={current}
                onChange={(event) => {
                    const raw = event.target.value;
                    onChange(raw === '' ? undefined : numberFromInput(raw));
                }}
                disabled={disabled}
                aria-describedby={props['aria-describedby']}
                aria-invalid={props['aria-invalid']}
                aria-labelledby={props['aria-labelledby']}
                className={cn(className)}
            />
            {/*
              * The unit, stated where the number is typed — the same arrangement `CurrencyInput`
              * uses for the ISO code. A UNIT PICKER would be friendlier and is deliberately not
              * here: the stored value is a scalar count of milliseconds, so the unit a user chose
              * is not recoverable from it, and a control whose displayed unit is remembered UI
              * state shows one reader `90 min` and the next `1.5 hr` for one stored value. The
              * READ side is where that reads badly, and `DurationDisplay` collapses the span to
              * its largest exact unit there, where the answer is derived rather than remembered.
              *
              * The SYMBOL comes from `Intl`, not from a message key, so that it cannot disagree with
              * the unit the read side renders through `Intl` for the same field.
              */}
            <Badge variant="outline">{millisecondUnitLabel(locale)}</Badge>
        </div>
    );
}
