// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Public `<ApprovalRequestDetail>` — ONE approval request, read by id: the record, the transition, who
 * may decide it, why it was asked, where it stands, and, while it is pending, the decision.
 *
 * It is the page a pending-approval notification links to, so it reads the request itself rather
 * than a page of the queue. Not found and not visible are ONE state, because the server answers both
 * with the same 404: a request is read only by its audience, and saying "it exists, you may not see
 * it" would tell an outsider what the 404 exists to withhold.
 *
 * The actions follow the queue's rule: disabled for a caller who holds none of the request's
 * `required_roles` — its originator, who may read it but decide it only if they also hold one, is
 * the case. Deciding needs a required role either way, approving or rejecting; the server is still
 * the authority, and any refusal it answers (`self_approval_refused` included) is what the dialog
 * shows.
 */

import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import type { ApprovalRequestItem, ApprovalRequestStatus } from '@zarel-ai/sdk';
import { InlineSkeleton } from '../lib/inline-skeleton.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { EntityContext } from '../context/entity-context.js';
import { useI18n, type LibraryI18n } from '../i18n/use-i18n.js';
import { formatDateTime } from '../lib/format-value.js';
import { useContractWording } from '../context/use-contract-wording.js';
import { useApprovalRequest } from './hooks/use-approval-request.js';
import { TransitionDecision, canResolveRequest } from './transition-decision.js';
import { approvalRequestChange, approvalRequestRoles, approvalRequestTarget } from './approval-request-subject.js';
import { ApprovalRequestValues } from './approval-request-values.js';

export interface ApprovalRequestDetailProps {
    approvalRequestId: string;
}

/**
 * Each status's label by a LITERAL `t` call, not through a key table: the package's key census
 * reads `t('…')` and would call a tabled key dead. Exhaustive over the type — a new status leaves
 * a path with no return, which is a compile error.
 */
function statusLabel(t: LibraryI18n['t'], status: ApprovalRequestStatus): string {
    switch (status) {
    case 'pending': return t('transitions.status.pending');
    case 'approved': return t('transitions.status.approved');
    case 'rejected': return t('transitions.status.rejected');
    case 'expired': return t('transitions.status.expired');
    case 'superseded': return t('transitions.status.superseded');
    case 'run_ended': return t('transitions.status.runEnded');
    }
}

function isNotFound(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { status?: unknown }).status === 404;
}

export function ApprovalRequestDetail(props: ApprovalRequestDetailProps): React.JSX.Element {
    const { t, locale, timeZone } = useI18n();
    const wording = useContractWording();
    const when = (iso: string): string => formatDateTime(iso, { locale, ...(timeZone !== undefined ? { timeZone } : {}) });
    const ctx = React.useContext(EntityContext);
    const query = useApprovalRequest(props.approvalRequestId);

    if (query.isLoading) {
        return (
            <div className="flex flex-col gap-2" aria-busy="true">
                <InlineSkeleton />
                <InlineSkeleton />
            </div>
        );
    }

    if (query.isError || !query.data) {
        if (isNotFound(query.error)) {
            return <InlineAlert>{t('transitions.detail.notFound')}</InlineAlert>;
        }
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

    const request: ApprovalRequestItem = query.data;
    const rows: Array<[string, React.ReactNode, string]> = [
        [t('transitions.queue.column.entity'), (
            <span key="record" className="flex flex-col gap-0.5">
                <span>{approvalRequestTarget(t, request, wording)}</span>
                <ApprovalRequestValues request={request} wording={wording} />
            </span>
        ), 'record'],
        [t('transitions.queue.column.transition'), approvalRequestChange(t, request, wording), 'edge'],
        [t('transitions.queue.column.roles'), approvalRequestRoles(request, wording), 'roles'],
        [t('transitions.queue.column.reason'), request.reason ?? '—', 'reason'],
        [t('transitions.detail.status'), statusLabel(t, request.status), 'status'],
        [t('transitions.queue.column.created'), when(request.created_at), 'created'],
    ];
    // A request needing several distinct deciders says how many have approved it so far.
    if (request.quorum > 1) {
        rows.push([t('transitions.detail.approvals'), t('transitions.detail.approvalsOf', { given: request.approvals_given, required: request.quorum }), 'approvals']);
    }
    // a held write shows exactly what an approval lets the run write, and what came of it.
    if (request.kind === 'write') {
        rows.push([t('transitions.write.params'), <pre key="params" className="whitespace-pre-wrap text-xs">{JSON.stringify(request.params, null, 2)}</pre>, 'params']);
        if (request.carried_out_at !== undefined) rows.push([t('transitions.write.carriedOutAt'), request.carried_out_at, 'carried-out']);
        // The refusal's own words, in the reader's language, reach only the one who asked it; everyone else reads the reason's code.
        if (request.not_carried_out_reason !== undefined) rows.push([t('transitions.write.notCarriedOut'), request.not_carried_out_words?.description ?? request.not_carried_out_reason, 'not-carried-out']);
    }
    // a role assignment shows until when the grant would hold, and what came of it once approved.
    if (request.kind === 'role_assignment') {
        rows.push([t('transitions.roleAssignment.until'), request.assignment_expires_at ?? t('transitions.roleAssignment.permanent'), 'assignment-expires']);
        if (request.carried_out_at !== undefined) rows.push([t('transitions.roleAssignment.grantedAt'), request.carried_out_at, 'carried-out']);
        if (request.not_carried_out_reason !== undefined) rows.push([t('transitions.roleAssignment.notGranted'), request.not_carried_out_reason, 'not-carried-out']);
    }
    // a tool request shows what came of the call once decided: sent, or why it was not.
    if (request.kind === 'tool_outcome' || request.kind === 'tool_call') {
        if (request.carried_out_at !== undefined) rows.push([t('transitions.tool.carriedOutAt'), request.carried_out_at, 'carried-out']);
        if (request.not_carried_out_reason !== undefined) rows.push([t('transitions.tool.notCarriedOut'), request.not_carried_out_reason, 'not-carried-out']);
    }
    if (request.status !== 'pending') {
        rows.push(
            [t('transitions.detail.resolvedBy'), request.resolved_by ?? '—', 'resolved-by'],
            [t('transitions.detail.resolvedAt'), request.resolved_at != null ? when(request.resolved_at) : '—', 'resolved-at'],
            [t('transitions.detail.notes'), request.decision_notes ?? '—', 'notes'],
        );
    }

    return (
        <div className="flex flex-col gap-4" data-testid={`approval-request-${request.approval_request_id}`}>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
                {rows.map(([label, value, key]) => (
                    <React.Fragment key={key}>
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd data-testid={`approval-request-${key}`}>{value}</dd>
                    </React.Fragment>
                ))}
            </dl>
            {request.status === 'pending' && (
                <TransitionDecision
                    request={request}
                    disabled={!canResolveRequest(request, ctx?.userRoles)}
                    disabledReason={t('transitions.cannotResolveTooltip')}
                    testIdPrefix="approval-request"
                />
            )}
        </div>
    );
}
