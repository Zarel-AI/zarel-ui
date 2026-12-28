// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

export function StringDisplay({ field: _field, value, className }: PerTypeDisplayProps): JSX.Element {
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    return <span className={className}>{stringFromInput(value)}</span>;
}

export function StringInput(props: PerTypeInputProps): JSX.Element {
    const { Input, Textarea } = usePrimitives();
    const { id, field, value, onChange, disabled, className } = props;
    const text = stringFromInput(value);
    const multiline = Boolean((field.config as { multiline?: boolean } | undefined)?.multiline);

    if (multiline) {
        return (
            <Textarea
                id={id}
                value={text}
                onChange={(event) => onChange(event.target.value)}
                disabled={disabled}
                aria-describedby={props['aria-describedby']}
                aria-invalid={props['aria-invalid']}
                aria-labelledby={props['aria-labelledby']}
                className={className}
            />
        );
    }

    return (
        <Input
            id={id}
            type="text"
            value={text}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
            className={className}
        />
    );
}
