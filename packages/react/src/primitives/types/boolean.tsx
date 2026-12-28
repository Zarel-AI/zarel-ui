// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { EM_DASH } from '../../lib/format-value.js';
import { useI18n } from '../../i18n/use-i18n.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

export function BooleanDisplay({ field: _field, value, className }: PerTypeDisplayProps): JSX.Element {
    const { Badge } = usePrimitives();
    const { t } = useI18n();
    if (value === true) {
        return <Badge variant="default" className={className}>{t('common.yes')}</Badge>;
    }
    if (value === false) {
        return <Badge variant="secondary" className={className}>{t('common.no')}</Badge>;
    }
    return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
}

export function BooleanInput(props: PerTypeInputProps): JSX.Element {
    const { Checkbox } = usePrimitives();
    const { id, value, onChange, disabled, className } = props;
    const checked = value === true;

    return (
        <Checkbox
            id={id}
            checked={checked}
            onCheckedChange={(next) => onChange(Boolean(next))}
            disabled={disabled}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
            className={className}
        />
    );
}
