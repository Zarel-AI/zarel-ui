// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { cn } from '../lib/cn.js';
import { FieldDisplay } from '../primitives/field-display.js';
import { useEntityContext } from '../context/entity-context.js';
import { useI18n } from '../i18n/use-i18n.js';

export interface EntityFieldDisplayProps {
    name: string;
    value: unknown;
    className?: string;
}

function Skeleton({ className }: { className?: string }): JSX.Element {
    const { t } = useI18n();
    return (
        <span
            role="status"
            aria-live="polite"
            aria-label={t('common.loadingField')}
            className={cn(
                'inline-block h-4 w-24 animate-pulse rounded bg-muted align-middle',
                className,
            )}
        />
    );
}

function InlineError({ message, className }: { message: string; className?: string }): JSX.Element {
    return (
        <span role="alert" className={cn('text-xs text-destructive', className)}>
            {message}
        </span>
    );
}

export function EntityFieldDisplay(props: EntityFieldDisplayProps): JSX.Element {
    const { name, value, className } = props;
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

    return <FieldDisplay field={field} value={value} className={className} />;
}
