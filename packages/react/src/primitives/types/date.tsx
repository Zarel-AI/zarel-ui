// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { dateFromInput } from '../../validation/coercers.js';
import { EM_DASH, formatDate, formatDateTime } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

export function DateDisplay({ field, value, className }: PerTypeDisplayProps): JSX.Element {
    const { locale, timeZone } = useI18n();
    const date = dateFromInput(value);
    if (!date) {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    // `datetime` carries a meaningful instant → show time-of-day in the viewer's
    // timezone; a plain `date` is calendar-only → date rendered in UTC.
    const text = field.type === 'datetime'
        ? formatDateTime(date, { locale, timeZone })
        : formatDate(date, { locale });
    return <span className={className}>{text}</span>;
}

export function DateInput(props: PerTypeInputProps): JSX.Element {
    const { DatePicker } = usePrimitives();
    const { id, value, onChange, disabled, className } = props;
    const current = dateFromInput(value);

    return (
        <DatePicker
            id={id}
            value={current ?? undefined}
            onChange={(next) => onChange(next)}
            disabled={disabled}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
            className={className}
        />
    );
}
