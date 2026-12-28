// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `<TransitionDecision>` — the approve / reject actions on ONE pending approval request, with the
 * confirmation dialog that collects the optional notes and shows a refusal.
 *
 * The ONE implementation of deciding a request: the queue renders it per row and
 * `<ApprovalRequestDetail>` renders it for the request a notification links to. A refusal —
 * `self_approval_refused` included — is the server's, shown in the dialog with its message; this
 * component judges nothing beyond what it is told is `disabled`.
 */

import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import type { ApprovalRequestItem, ApprovalRequestResolveInput, ZarelAPIError } from '@zarel-ai/sdk';
import { useI18n } from '../i18n/use-i18n.js';
import { useContractWording } from '../context/use-contract-wording.js';
import { TransitionConfirmDialog } from './transition-confirm-dialog.js';
import { approvalRequestChange, approvalRequestEntity } from './approval-request-subject.js';
import { useResolveApprovalRequest } from './hooks/use-resolve-approval-request.js';

export interface TransitionDecisionProps {
    request: ApprovalRequestItem;
    /** Renders both actions disabled, with `disabledReason` as their tooltip. */
    disabled?: boolean;
    disabledReason?: string;
    /** Prefix of the two buttons' test ids: `${testIdPrefix}-approve-${id}` / `-reject-`. */
    testIdPrefix: string;
}

/**
 * Whether a caller holding `userRoles` may decide `request` — one of its `required_roles`, approving
 * or rejecting alike. No role context answers yes (best effort; the server decides). The one rule the
 * queue and the detail page both disable their actions by.
 */
export function canResolveRequest(request: ApprovalRequestItem, userRoles: readonly string[] | undefined): boolean {
    if (!userRoles || userRoles.length === 0) return true;
    return request.required_roles.some((role) => userRoles.includes(role));
}

type Decision = 'approved' | 'rejected';

/** The entity a decision invalidates the reads of; a role assignment is about none. */
function entityOf(request: ApprovalRequestItem): { entity_name?: string } {
    const entity = approvalRequestEntity(request);
    return entity !== undefined ? { entity_name: entity } : {};
}

export function TransitionDecision(props: TransitionDecisionProps): React.JSX.Element {
    const { t } = useI18n();
    const wording = useContractWording();
    const { request } = props;
    const [decision, setDecision] = React.useState<Decision | null>(null);
    const mutation = useResolveApprovalRequest();

    const close = (): void => {
        setDecision(null);
        mutation.reset();
    };

    const confirm = async (text?: string): Promise<void> => {
        if (!decision) return;
        // `status`, not `decision`, and this is a BEHAVIOUR fix rather than a rename (moved here from
        // the queue). `patchTransition` reads `status` / `decision_notes` and ignores everything
        // else, so the queue once approved nothing: with a note it patched the note alone and left
        // the request `pending`; without one the route refused a body with no recognised key. Only
        // setting `status` routes through the ADR-0104 resolution seam.
        // `ApprovalRequestResolveInput`, so omitting `status` is a COMPILE error here and not a
        // surface that silently annotates. This file is under `tsc` (the tests beside it are not),
        // so this is where the type binds.
        const body: ApprovalRequestResolveInput = {
            status: decision,
            ...(text ? { decision_notes: text } : {}),
        };
        await mutation.mutateAsync({
            approvalRequestId: request.approval_request_id,
            body,
            ...entityOf(request),
        });
        close();
    };

    const apiError = mutation.error as ZarelAPIError | Error | undefined;
    const serverError = apiError
        ? {
            message: thrownTextOf(apiError),
            code: (apiError as ZarelAPIError).code,
            field: (apiError as ZarelAPIError).field,
        }
        : null;
    const tooltip = props.disabled ? props.disabledReason : undefined;
    const id = request.approval_request_id;

    return (
        <>
            <div className="flex gap-2">
                <button
                    type="button"
                    className="rounded-md bg-primary px-3 py-1 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    onClick={() => setDecision('approved')}
                    disabled={props.disabled}
                    title={tooltip}
                    data-testid={`${props.testIdPrefix}-approve-${id}`}
                >
                    {t('transitions.approve.label')}
                </button>
                <button
                    type="button"
                    className="rounded-md border border-destructive px-3 py-1 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
                    onClick={() => setDecision('rejected')}
                    disabled={props.disabled}
                    title={tooltip}
                    data-testid={`${props.testIdPrefix}-reject-${id}`}
                >
                    {t('transitions.reject.label')}
                </button>
            </div>
            {decision && (
                <TransitionConfirmDialog
                    open={true}
                    onClose={close}
                    preview={approvalRequestChange(t, request, wording)}
                    requiresReason={false}
                    mode={decision === 'approved' ? 'resolve-approve' : 'resolve-reject'}
                    onConfirm={confirm}
                    serverError={serverError}
                />
            )}
        </>
    );
}
