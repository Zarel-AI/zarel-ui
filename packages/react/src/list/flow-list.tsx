// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <FlowList>.
 *
 * Lists all flows in the active contract. Locale-resolved labels with
 * en-fallback; "+ New" callback.
 */
import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { useQuery } from '@tanstack/react-query';
import { useI18n } from '../i18n/use-i18n.js';
import { usePrimitives } from '../provider/use-primitives.js';
import { requireDefaultFlowsFetcher } from '../fetchers/flows-fetcher.js';
import { isOk, type Flow } from '../fetchers/schemas/index.js';
import { ResourceLoadError } from '../forms/resource-load-error.js';
import { resolveLabel } from '../i18n/locale-resolution.js';

export interface FlowListProps {
    onSelect?: (flowName: string) => void;
    onCreate?: () => void;
    /** Optional host override for the load-error message (see `RoleListProps.resolveErrorMessage`). */
    resolveErrorMessage?: (error: unknown) => string | undefined;
}

export function FlowList(props: FlowListProps): React.ReactElement {
    const { t, locale } = useI18n();
    const { Button } = usePrimitives();

    // Always-enabled query; see role-list.tsx for the timing rationale.
    const flowsQuery = useQuery({
        queryKey: ['@zarel-ai/react', 'flows', 'list'] as const,
        queryFn: () => requireDefaultFlowsFetcher().list(),
    });

    if (flowsQuery.error) {
        const msg = thrownTextOf(flowsQuery.error);
        const override = props.resolveErrorMessage?.(flowsQuery.error);
        return <p role="alert" data-testid="flow-list-not-configured">{override ?? (t(msg as never) || msg)}</p>;
    }

    if (flowsQuery.isPending) {
        return <output aria-live="polite" data-testid="flow-list-loading">{t('common.loading') || 'Loading…'}</output>;
    }

    const result = flowsQuery.data;
    if (!result || !isOk(result)) {
        return (
            <ResourceLoadError
                family="flows"
                responseKind="list"
                onRetry={() => void flowsQuery.refetch()}
                issues={result && !isOk(result) ? result.error.issues : undefined}
            />
        );
    }
    const items: ReadonlyArray<Flow> = result.value;

    return (
        <section aria-label={t('flows.list.label' as never) || 'Flows'} data-testid="flow-list">
            <header>
                <h2>{t('flows.list.heading' as never) || 'Flows'}</h2>
                {props.onCreate && (
                    <Button type="button" onClick={props.onCreate} data-testid="flow-list-new">
                        {t('flows.new' as never) || '+ New flow'}
                    </Button>
                )}
            </header>
            {items.length === 0 ? (
                <p data-testid="flow-list-empty">{t('flows.list.empty' as never) || 'No flows declared yet.'}</p>
            ) : (
                <ul data-testid="flow-list-items">
                    {items.map((flow) => {
                        const label = resolveLabel(flow.i18n, locale, flow.name);
                        return (
                            <li key={flow.name} data-testid={`flow-list-item-${flow.name}`}>
                                <button type="button" onClick={() => props.onSelect?.(flow.name)}>
                                    <strong>{label}</strong>
                                    {label !== flow.name && <code>{flow.name}</code>}
                                    <span data-testid={`flow-list-step-count-${flow.name}`}>{(flow.steps ?? []).length === 1 ? t('flows.list.stepCount.one') : t('flows.list.stepCount.other', { count: (flow.steps ?? []).length })}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
