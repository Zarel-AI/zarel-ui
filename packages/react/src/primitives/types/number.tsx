// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { numberFromInput, stringFromInput } from '../../validation/coercers.js';
import { EM_DASH, formatNumber } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

export function NumberDisplay({ field: _field, value, className }: PerTypeDisplayProps): JSX.Element {
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    const coerced = numberFromInput(value);
    if (coerced === undefined) {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    return <span className={className}>{formatNumber(coerced)}</span>;
}

export function NumberInput(props: PerTypeInputProps): JSX.Element {
    const { Input } = usePrimitives();
    const { id, value, onChange, disabled, className } = props;
    const display = value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value))
        ? ''
        : stringFromInput(value);

    return (
        <Input
            id={id}
            type="number"
            value={display}
            onChange={(event) => {
                const raw = event.target.value;
                onChange(raw === '' ? undefined : numberFromInput(raw));
            }}
            disabled={disabled}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
            className={className}
        />
    );
}
