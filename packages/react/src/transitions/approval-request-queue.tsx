// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Public `<ApprovalRequestQueue>` — HITL queue surface listing pending
 * approval requests, with default role-intersection filter and per-row
 * approve / reject actions opening the shared confirmation dialog.
 *
 * Catalog-driven visibility: trusts ctx.userRoles from the
 * EntityContext (or whatever `<EntityProvider>` is in scope). When mounted
 * outside an EntityProvider there are no roles to filter by, so no role
 * filter is sent and the empty state does not claim one.
 *
 * showAll: false (default) → filters by required_roles ∩ user_roles ≠ ∅
 *                            (server-side via SDK roles[] param).
 * showAll: true → fetches without role filter; rows the user cannot
 *                 resolve render with disabled buttons + tooltip.
 *
 * Each row's approve / reject is `<TransitionDecision>`, the one implementation of deciding a
 * request, which `<ApprovalRequestDetail>` renders too.
 */

import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import type { ApprovalRequestItem } from '@zarel-ai/sdk';
import { InlineSkeleton } from '../lib/inline-skeleton.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { useI18n } from '../i18n/use-i18n.js';
import { EntityContext } from '../context/entity-context.js';
import { formatDateTime } from '../lib/format-value.js';
import { useContractWording } from '../context/use-contract-wording.js';
import { TransitionDecision, canResolveRequest } from './transition-decision.js';
import { useApprovalRequests } from './hooks/use-approval-requests.js';
import { approvalRequestChange, approvalRequestTarget, approvalRequestEntity, approvalRequestRoles } from './approval-request-subject.js';
import { ApprovalRequestValues } from './approval-request-values.js';

export interface ApprovalRequestQueueProps {
    /** When true, shows ALL pending requests; non-resolvable rows render disabled. Default false. */
    showAll?: boolean;
    /**
     * Optional client-side narrowing by entity_name. An empty list is a filter to no entities: it
     * keeps no row, and the empty state says the filters matched nothing.
     */
    entityFilter?: string[];
}

const COLUMNS = ['entity', 'transition', 'roles', 'reason', 'created', 'actions'] as const;
type QueueColumn = typeof COLUMNS[number];

/** A column's label: one literal key per column, so the catalogue census sees every key it reads. */
function columnLabel(t: ReturnType<typeof useI18n>['t'], column: QueueColumn): string {
    switch (column) {
    case 'entity': return t('transitions.queue.column.entity');
    case 'transition': return t('transitions.queue.column.transition');
    case 'roles': return t('transitions.queue.column.roles');
    case 'reason': return t('transitions.queue.column.reason');
    case 'created': return t('transitions.queue.column.created');
    case 'actions': return t('transitions.queue.column.actions');
    }
}

export function ApprovalRequestQueue(props: ApprovalRequestQueueProps): React.JSX.Element {
    const { t, locale, timeZone } = useI18n();
    const wording = useContractWording();
    const ctx = React.useContext(EntityContext);
    const [showAll, setShowAll] = React.useState(props.showAll ?? false);
    // MEMOISED, and the `?? []` is why. A fresh `[]` on every render where the context carries no
    // roles gives `queryParams` (a `useMemo` below) and `canResolve` (a `useCallback`) a new
    // identity every render, so the query key object handed to `useApprovalRequests` was never
    // the same object twice. The value is identical either way; what changes is that downstream
    // memoisation can now do its job.
    const userRoles = React.useMemo(() => ctx?.userRoles ?? [], [ctx?.userRoles]);

    // When showAll is OFF AND we have user roles, supply them as the server-side filter. The
    // empty state reads these same two booleans, so it says "filtered" exactly when a filter
    // was applied: an entity list that is given, even empty, filters to those entities.
    const roleFiltered = !showAll && userRoles.length > 0;
    const queryParams = React.useMemo(() => {
        const base = { status: 'pending' as const };
        if (roleFiltered) {
            return { ...base, roles: userRoles as string[] };
        }
        return base;
    }, [roleFiltered, userRoles]);

    const query = useApprovalRequests(queryParams);

    const allRows = (query.data?.approval_requests ?? []) as ApprovalRequestItem[];
    const { entityFilter } = props;
    const entityFiltered = entityFilter !== undefined;
    const filteredRows = entityFiltered
        ? allRows.filter((r) => { const entity = approvalRequestEntity(r); return entity !== undefined && entityFilter.includes(entity); })
        : allRows;

    const canResolve = React.useCallback(
        (row: ApprovalRequestItem): boolean => canResolveRequest(row, userRoles),
        [userRoles],
    );

    if (query.isLoading) {
        return (
            <div className="flex flex-col gap-2" aria-busy="true">
                <InlineSkeleton />
                <InlineSkeleton />
                <InlineSkeleton />
            </div>
        );
    }

    if (query.isError) {
        return (
            <div className="flex flex-col gap-2">
                <InlineAlert>{query.error ? thrownTextOf(query.error) : t('common.errorFallback')}</InlineAlert>
                <button
                    type="button"
                    className="self-start rounded-md border border-input bg-background px-3 py-1 text-sm hover:bg-accent"
                    onClick={() => { void query.refetch(); }}
                >
                    {t('transitions.queue.retry')}
                </button>
            </div>
        );
    }

    const isFiltered = roleFiltered || entityFiltered;
    const emptyMessage = isFiltered
        ? t('transitions.queue.emptyFiltered')
        : t('transitions.queue.empty');

    const rowCount = filteredRows.length;
    const rowCountLabel = rowCount === 1
        ? t('transitions.queue.rowCount.one', { count: rowCount })
        : t('transitions.queue.rowCount.other', { count: rowCount });

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                    {rowCountLabel}
                </span>
                <label className="inline-flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={showAll}
                        onChange={(e) => setShowAll(e.target.checked)}
                        data-testid="transition-queue-show-all"
                    />
                    {t('transitions.queue.showAll')}
                </label>
            </div>

            {filteredRows.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                    <p className="text-muted-foreground">{emptyMessage}</p>
                </div>
            ) : (
                // One markup, two layouts, chosen by the width of the space the queue is given (a
                // container query), not the screen's: the Desk mounts it beside its rail and the
                // Dashboard inside a page, and six columns need about 48rem. Narrower, each request
                // is a card, its header row hidden and every cell naming its column, so the decision
                // buttons stay in view instead of past the border of a scrolled table. Wider, the table
                // still scrolls sideways if long content outgrows the space. The table roles are
                // explicit because a table element laid out as a block loses its implicit ones.
                <div className="@container overflow-x-auto rounded-lg border">
                    <table role="table" className="block w-full text-sm @3xl:table">
                        <thead role="rowgroup" className="hidden @3xl:table-header-group">
                            <tr role="row" className="border-b bg-muted/40 text-left text-muted-foreground">
                                {COLUMNS.map((column) => (
                                    <th key={column} role="columnheader" scope="col" className="px-4 py-3 font-medium">{columnLabel(t, column)}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody role="rowgroup" className="block @3xl:table-row-group">
                            {filteredRows.map((row) => {
                                const resolvable = canResolve(row);
                                const tooltip = resolvable ? undefined : t('transitions.cannotResolveTooltip');
                                const cell = (column: QueueColumn, className: string, content: React.ReactNode): React.JSX.Element => (
                                    <td role="cell" data-column={column} className={`block px-4 py-1.5 @3xl:table-cell @3xl:py-3 ${className}`}>
                                        <span className="block text-xs font-medium text-muted-foreground @3xl:hidden">{columnLabel(t, column)}</span>
                                        {content}
                                    </td>
                                );
                                return (
                                    <tr
                                        role="row"
                                        key={row.approval_request_id}
                                        className="block border-b py-2 last:border-b-0 hover:bg-muted/30 @3xl:table-row @3xl:py-0"
                                        data-testid={`queue-row-${row.approval_request_id}`}
                                    >
                                        {cell('entity', '', (
                                            <span className="flex flex-col gap-0.5">
                                                <span className="font-medium">{approvalRequestTarget(t, row, wording)}</span>
                                                <ApprovalRequestValues request={row} wording={wording} />
                                            </span>
                                        ))}
                                        {cell('transition', '', approvalRequestChange(t, row, wording))}
                                        {cell('roles', '', approvalRequestRoles(row, wording))}
                                        {cell('reason', 'text-muted-foreground', row.reason ?? '—')}
                                        {cell('created', 'text-muted-foreground', (
                                            <time dateTime={row.created_at}>{formatDateTime(row.created_at, { locale, ...(timeZone !== undefined ? { timeZone } : {}) })}</time>
                                        ))}
                                        {cell('actions', '', (
                                            <TransitionDecision
                                                request={row}
                                                disabled={!resolvable}
                                                {...(tooltip !== undefined ? { disabledReason: tooltip } : {})}
                                                testIdPrefix="queue"
                                            />
                                        ))}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
