// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Panel-level fallback for fetcher parse errors.
 *
 * Strict result-or-error UX with a panel-level fallback. Render-time
 * component is intentionally tiny; the fallback must be non-fatal — this
 * satisfies it with a `role="alert"` block and a retry control.
 *
 * An admin-page ErrorBoundary wrap is out of scope for this component.
 */
import * as React from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { usePrimitives } from '../provider/use-primitives.js';
import type { ParseError, ResourceFamily } from '../fetchers/schemas/index.js';

export interface ResourceLoadErrorProps {
    readonly family: ResourceFamily;
    readonly responseKind?: 'list' | 'detail';
    readonly onRetry?: () => void;
    readonly issues?: ReadonlyArray<{
        readonly path: ReadonlyArray<string | number>;
        readonly message: string;
    }>;
}

export function ResourceLoadError(props: ResourceLoadErrorProps): React.ReactElement {
    const { t } = useI18n();
    const { Button } = usePrimitives();
    const responseKind = props.responseKind ?? 'list';

    return (
        <aside
            role="alert"
            data-testid={`resource-load-error-${props.family}`}
            className="rounded-md border border-destructive/50 bg-destructive/5 p-4 flex flex-col gap-2"
        >
            <p className="text-sm font-medium">
                {t(`resourceLoadError.${props.family}.${responseKind}` as never) ||
                    `Couldn't load ${props.family} (${responseKind}).`}
            </p>
            {props.issues && props.issues.length > 0 && (
                <details className="text-xs opacity-70">
                    <summary>{t('resourceLoadError.details' as never) || 'Show details'}</summary>
                    <ul className="ml-4 list-disc">
                        {props.issues.slice(0, 5).map((iss, idx) => (
                            <li key={`${idx}-${iss.message}`}>
                                <code>{iss.path.join('.') || '(root)'}</code>: {iss.message}
                            </li>
                        ))}
                    </ul>
                </details>
            )}
            {props.onRetry && (
                <Button type="button" variant="outline" onClick={props.onRetry}>
                    {t('resourceLoadError.retry' as never) || 'Retry'}
                </Button>
            )}
        </aside>
    );
}

export function isParseErrorFromFamily(value: unknown, family: ResourceFamily): value is ParseError {
    return (
        typeof value === 'object' &&
        value !== null &&
        (value as { kind?: unknown }).kind === 'parse-error' &&
        (value as { resourceFamily?: unknown }).resourceFamily === family
    );
}
