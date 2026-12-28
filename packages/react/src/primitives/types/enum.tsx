// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

export function EnumDisplay({ field, value, className }: PerTypeDisplayProps): JSX.Element {
    const { Badge } = usePrimitives();
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    const code = stringFromInput(value);
    // Prefer the contract's localized enum label; fall back to the raw code
    // when no label was authored (resolveLocaleValues omits unlabeled options).
    const display = (field.values != null && Object.prototype.hasOwnProperty.call(field.values, code) ? field.values[code] : undefined) ?? code;
    return <Badge variant="secondary" className={className}>{display}</Badge>;
}

export function EnumInput(props: PerTypeInputProps): JSX.Element {
    const { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } = usePrimitives();
    const { t } = useI18n();
    const { id, field, value, onChange, disabled, className } = props;
    const options = field.options ?? [];
    const selected = value === null || value === undefined ? '' : stringFromInput(value);

    return (
        <Select
            value={selected || undefined}
            onValueChange={(next) => onChange(next)}
            disabled={disabled}
        >
            <SelectTrigger
                id={id}
                aria-describedby={props['aria-describedby']}
                aria-invalid={props['aria-invalid']}
                aria-labelledby={props['aria-labelledby']}
                className={className}
            >
                <SelectValue placeholder={t('common.selectPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
                {options.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                        {(field.values != null && Object.prototype.hasOwnProperty.call(field.values, opt) ? field.values[opt] : undefined) ?? opt}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
