// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { cn } from '../lib/utils.js';

export interface DatePickerProps {
    value: Date | undefined;
    onChange: (next: Date | undefined) => void;
    disabled?: boolean;
    className?: string;
    id?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
}

// Format a Date as YYYY-MM-DD using local-timezone accessors so the
// `<input type="date">` value matches what `Intl.DateTimeFormat` (used by the
// sibling `DateDisplay`) renders for the same Date. `toISOString()` would
// shift the date by up to one day in non-UTC zones, producing a visible
// mismatch between input and display.
function toIsoDate(value: Date | undefined): string {
    if (!value) return '';
    const time = value.getTime();
    if (Number.isNaN(time)) return '';
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function fromInput(raw: string): Date | undefined {
    if (raw === '') return undefined;
    // `<input type="date">` always emits YYYY-MM-DD. Construct the Date in
    // local time so it round-trips through `toIsoDate` and renders the same
    // calendar day under `Intl.DateTimeFormat` regardless of timezone.
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (match) {
        const [, y, m, d] = match;
        const parsed = new Date(Number(y), Number(m) - 1, Number(d));
        return Number.isNaN(parsed.getTime()) ? undefined : parsed;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return undefined;
    return parsed;
}

const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
    ({ value, onChange, disabled, className, id, ...aria }, ref) => {
        const handleChange = React.useCallback(
            (event: React.ChangeEvent<HTMLInputElement>) => {
                onChange(fromInput(event.target.value));
            },
            [onChange],
        );

        return (
            <input
                ref={ref}
                id={id}
                type="date"
                value={toIsoDate(value)}
                onChange={handleChange}
                disabled={disabled}
                aria-labelledby={aria['aria-labelledby']}
                aria-describedby={aria['aria-describedby']}
                aria-invalid={aria['aria-invalid']}
                className={cn(
                    'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
                    className,
                )}
            />
        );
    },
);
DatePicker.displayName = 'DatePicker';

export { DatePicker };
