// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { cn } from '../lib/cn.js';
import { FieldInput } from '../primitives/field-input.js';
import { useEntityContext } from '../context/entity-context.js';
import { useI18n } from '../i18n/use-i18n.js';

export interface EntityFieldProps {
    name: string;
    value: unknown;
    onChange: (next: unknown) => void;
    error?: string;
    disabled?: boolean;
    labelOverride?: string;
    className?: string;
}

function Skeleton({ className }: { className?: string }): JSX.Element {
    const { t } = useI18n();
    return (
        <div
            role="status"
            aria-live="polite"
            aria-label={t('common.loadingField')}
            className={cn(
                'flex h-10 w-full animate-pulse items-center rounded-md bg-muted',
                className,
            )}
        />
    );
}

function InlineError({ message, className }: { message: string; className?: string }): JSX.Element {
    return (
        <p role="alert" className={cn('text-xs text-destructive', className)}>
            {message}
        </p>
    );
}

export function EntityField(props: EntityFieldProps): JSX.Element {
    const { name, value, onChange, error, disabled, labelOverride, className } = props;
    const ctx = useEntityContext();
    const { t } = useI18n();

    if (ctx.loading) {
        return <Skeleton className={className} />;
    }
    if (ctx.error) {
        return <InlineError message={thrownTextOf(ctx.error)} className={className} />;
    }
    const field = ctx.fields.get(name);
    if (!field) {
        return (
            <InlineError
                message={t('forms.fieldNotFound', { name, entity: ctx.entity })}
                className={className}
            />
        );
    }

    return (
        <FieldInput
            field={field}
            value={value}
            onChange={onChange}
            error={error}
            disabled={disabled}
            labelOverride={labelOverride}
            className={className}
        />
    );
}
