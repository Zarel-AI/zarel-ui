// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
/**
 * Public `<TransitionTimeline>` — read-only history of state-machine events
 * for a record. Renders entries in reverse chronological order (most recent
 * on top).
 *
 * Two-step fetch (per research §R9):
 *   1. listInstances(entity_name) → filter client-side by record_id (and
 *      optionally field_name).
 *   2. For each matching instance, listEvents(entity_name, instance_id).
 *
 * When `field` is omitted (Q1 resolution), renders ALL per-field timelines
 * stacked under per-field subheaders. Single-field records render without
 * a redundant subheader.
 */

import { useQuery } from '@tanstack/react-query';
import type {
    StateMachineEvent,
    StateMachineEventListResponse,
    StateMachineInstance,
    StateMachineInstanceListResponse,
} from '@zarel-ai/sdk';
import { InlineSkeleton } from '../lib/inline-skeleton.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { formatRelativeTime } from '../lib/format-relative-time.js';
import { useI18n } from '../i18n/use-i18n.js';
import { useContractWording } from '../context/use-contract-wording.js';
import { stateMachineEventsKey, stateMachineInstancesKey } from './invalidation-keys.js';
import { requireDefaultStateMachineFetcher } from './state-machine-fetcher.js';

export interface TransitionTimelineProps {
    entity: string;
    recordId: number;
    field?: string;
}

interface FieldTimeline {
    fieldName: string;
    instanceId: string;
    events: StateMachineEvent[];
}

function relativeFromIso(iso: string, locale: string): string {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return iso;
    const diff = Date.now() - then;
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return formatRelativeTime(sec, 'second', locale);
    const min = Math.floor(sec / 60);
    if (min < 60) return formatRelativeTime(min, 'minute', locale);
    const hr = Math.floor(min / 60);
    if (hr < 24) return formatRelativeTime(hr, 'hour', locale);
    const d = Math.floor(hr / 24);
    return formatRelativeTime(d, 'day', locale);
}

export function TransitionTimeline(props: TransitionTimelineProps): JSX.Element {
    const { t, locale } = useI18n();
    const wording = useContractWording();

    const instancesQuery = useQuery<StateMachineInstanceListResponse, unknown>({
        queryKey: stateMachineInstancesKey(props.entity),
        queryFn: () => requireDefaultStateMachineFetcher().listInstances(),
    });

    const eventsQuery = useQuery<StateMachineEventListResponse, unknown>({
        queryKey: stateMachineEventsKey(props.entity),
        queryFn: () => requireDefaultStateMachineFetcher().listEvents({ entity_name: props.entity }),
    });

    if (instancesQuery.isLoading || eventsQuery.isLoading) {
        return (
            <div className="flex flex-col gap-2" aria-busy="true">
                <InlineSkeleton />
                <InlineSkeleton />
            </div>
        );
    }

    if (instancesQuery.isError || eventsQuery.isError) {
        const err = instancesQuery.error ?? eventsQuery.error;
        return <InlineAlert>{err ? thrownTextOf(err) : t('common.errorFallback')}</InlineAlert>;
    }

    const allInstances = (instancesQuery.data?.instances ?? []) as StateMachineInstance[];
    const allEvents = (eventsQuery.data?.events ?? []) as StateMachineEvent[];

    const matchingInstances = allInstances.filter((i) => {
        if (i.entity_name !== props.entity) return false;
        if (i.record_id !== props.recordId) return false;
        if (props.field && i.field_name !== props.field) return false;
        return true;
    });

    if (matchingInstances.length === 0) {
        return (
            <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="text-sm text-muted-foreground">{t('transitions.timeline.empty')}</p>
            </div>
        );
    }

    const eventsByInstance = new Map<string, StateMachineEvent[]>();
    for (const event of allEvents) {
        const list = eventsByInstance.get(event.instance_id) ?? [];
        list.push(event);
        eventsByInstance.set(event.instance_id, list);
    }

    const timelines: FieldTimeline[] = matchingInstances.map((inst) => {
        const events = (eventsByInstance.get(inst.id) ?? []).slice().sort((a, b) => {
            const aTs = new Date(a.created_at).getTime();
            const bTs = new Date(b.created_at).getTime();
            return bTs - aTs;
        });
        return { fieldName: inst.field_name, instanceId: inst.id, events };
    });

    const totalEvents = timelines.reduce((sum, t) => sum + t.events.length, 0);
    if (totalEvents === 0) {
        return (
            <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="text-sm text-muted-foreground">{t('transitions.timeline.empty')}</p>
            </div>
        );
    }

    const showSubheaders = !props.field && timelines.length > 1;

    return (
        <div className="flex flex-col gap-4">
            {timelines.map((tl) => (
                <section key={tl.instanceId} className="flex flex-col gap-2">
                    {showSubheaders && (
                        <h4 className="text-sm font-medium text-muted-foreground">
                            {wording.fieldLabel(props.entity, tl.fieldName)}
                        </h4>
                    )}
                    {tl.events.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{t('transitions.timeline.empty')}</p>
                    ) : (
                        <ol className="flex flex-col gap-2">
                            {tl.events.map((event) => {
                                const reason = (event.payload as { reason?: string } | undefined)?.reason;
                                return (
                                    <li
                                        key={event.id}
                                        className="rounded-md border bg-background p-3"
                                        data-testid={`timeline-event-${event.id}`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-medium">
                                                {wording.stateLabel(props.entity, tl.fieldName, event.from_state)} → {wording.stateLabel(props.entity, tl.fieldName, event.to_state)}
                                            </span>
                                            <span
                                                className="text-xs text-muted-foreground"
                                                title={event.created_at}
                                            >
                                                {relativeFromIso(event.created_at, locale)}
                                            </span>
                                        </div>
                                        <div className="mt-1 text-xs text-muted-foreground">
                                            {event.actor ?? t('transitions.timeline.actor')}
                                            {event.actor_role ? ` (${wording.roleLabel(event.actor_role)})` : ''}
                                        </div>
                                        {reason && (
                                            <details className="mt-2">
                                                <summary className="cursor-pointer text-xs text-primary">
                                                    {t('transitions.reason.label')}
                                                </summary>
                                                <p className="mt-1 text-xs">{reason}</p>
                                            </details>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </section>
            ))}
        </div>
    );
}
