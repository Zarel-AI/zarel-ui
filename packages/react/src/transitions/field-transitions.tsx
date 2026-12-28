// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Public `<FieldTransitions>` — one button per transition the reader can take from the record's current state, taken the way the
 * contract says it is taken.
 *
 * WHO MAY DO WHAT is the engine's judgement and this reads it, never the roles: the per-user catalog answers it for the field in
 * `actor_transitions` (the transitions the reader takes) and `actor_requests` (the ones they may only ask for, which wait for an
 * approver). The record's current value picks the ones leaving it. Nothing else is offered.
 *
 *   - A transition the reader TAKES is taken through the write the transition names (its `as:` action, `POST /runtime/actions/{name}`),
 *     or the record's own update where it names none: the write that takes it opens the payment when it opens one, and answers a
 *     guard's consent (shown with every prompt) or a wait for a person (`pending_person_decision`) as any write does.
 *   - A transition the reader may only ASK for is raised as an approval request, which an approver decides.
 *   - A refusal is told in the reader's language from its code (`transitionRefusalOf`), never as the engine's sentence.
 */

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ActionDispatchSuccessResponse, ConfirmationGuard, RecordResponse, ZarelAPIError } from '@zarel-ai/sdk';
import { useEntityContext } from '../context/entity-context.js';
import { useEntityPermittedActions } from '../context/use-entity-permitted-actions.js';
import { useEntityRecord } from '../records/use-entity-record.js';
import { useI18n } from '../i18n/use-i18n.js';
import { transitionLine } from '../context/contract-wording.js';
import { useDispatchAction } from '../actions/use-dispatch-action.js';
import { ActionConfirmDialog } from '../actions/action-confirm-dialog.js';
import { useConsentedUpdateRecord } from '../mutations/use-update-record.js';
import { invalidateChangedRecord } from '../mutations/invalidation-keys.js';
import { useCreateApprovalRequest } from './hooks/use-create-approval-request.js';
import { useApprovalRequests } from './hooks/use-approval-requests.js';
import { TransitionConfirmDialog } from './transition-confirm-dialog.js';
import { transitionOffers, type RecordOwnership, type TransitionOffer } from './transition-offers.js';
import { requestChangesField } from './request-changes-field.js';
import { transitionRefusalOf, type TransitionRefusal } from './transition-refusal.js';

export interface FieldTransitionsProps {
    entity: string;
    recordId: number;
    field: string;
    /** Called when a transition went to an approver: a request was raised, or the write was held for one (`pendingDecision`). */
    onApprovalRequested?: (result: unknown) => void;
    /** Called once a transition was taken: the write's answer. */
    onTransitioned?: (result: ActionDispatchSuccessResponse | RecordResponse) => void;
}

/** A write the engine answered with a challenge: its guards, and the one retry that carries the reader's consent. */
interface Challenge {
    readonly guards: readonly ConfirmationGuard[];
    /** The consent token the engine bound to the write as submitted. */
    readonly token: string;
    readonly retry: (confirmationToken: string) => Promise<void>;
}

/** The record's own word on whom it belongs to, as the reader's grants let it be read. */
function ownershipOf(record: Record<string, unknown>, readerName: string | undefined): RecordOwnership {
    const owner = Object.prototype.hasOwnProperty.call(record, 'owner_name') ? record.owner_name : undefined;
    if (typeof owner !== 'string' || readerName === undefined) return 'unknown';
    return owner === readerName ? 'mine' : 'theirs';
}

export function FieldTransitions(props: FieldTransitionsProps): React.JSX.Element | null {
    const ctx = useEntityContext();
    const { t } = useI18n();
    const { wording } = ctx;
    const recordQuery = useEntityRecord(props.entity, props.recordId);
    const permitted = useEntityPermittedActions();

    const [pending, setPending] = React.useState<TransitionOffer | null>(null);
    const [challenge, setChallenge] = React.useState<Challenge | null>(null);
    const [refusal, setRefusal] = React.useState<TransitionRefusal | null>(null);
    const [waiting, setWaiting] = React.useState(false);
    const [submitting, setSubmitting] = React.useState(false);
    const queryClient = useQueryClient();
    const request = useCreateApprovalRequest();
    const dispatch = useDispatchAction();
    const update = useConsentedUpdateRecord(props.entity, props.recordId);
    // Whether a request already waits on this field comes from the server, in the requests the reader may read (the list's own
    // audience rule: no request is told to someone who may not know of it), so it survives a reload and ends when the request is
    // decided, rejected or expired. A reader who may not read it learns it from the engine's refusal (`approval_request_pending`).
    const pendingRequests = useApprovalRequests({ status: 'pending' });
    // What the reader was told locally (a held write, or a refusal for a request they may not read) stands until the list is read again:
    // from then on the server's answer is the only one, so a request decided, rejected or expired leaves no stale notice.
    const listedAt = pendingRequests.dataUpdatedAt;
    const seenListedAt = React.useRef(listedAt);
    React.useEffect(() => {
        if (listedAt === seenListedAt.current) return;
        seenListedAt.current = listedAt;
        setWaiting(false);
    }, [listedAt]);
    const waitsOnApprover = (pendingRequests.data?.approval_requests ?? []).some((candidate) =>
        requestChangesField(candidate, { entity: props.entity, recordId: props.recordId, field: props.field }));

    const tool = ctx.transitionTools.find((candidate) => candidate.field_name === props.field);
    if (!tool) return null;

    // Resolve the current state from the record. Until the record loads, render nothing (no flash of buttons).
    const recordData = (recordQuery.data ?? {}) as Record<string, unknown>;
    const value = Object.prototype.hasOwnProperty.call(recordData, props.field) ? recordData[props.field] : undefined;
    const currentState = typeof value === 'string' ? value : typeof value === 'number' || typeof value === 'boolean' ? String(value) : null;
    if (currentState === null) return null;

    const offers = transitionOffers(tool, currentState, ownershipOf(recordData, ctx.userName), permitted.requiresNamedAction('update'));
    const isWaiting = waiting || waitsOnApprover;
    if (offers.length === 0 && !isWaiting) return null;

    const closeDialog = (): void => {
        setPending(null);
        setRefusal(null);
    };

    /** Say what became of a refused or held write: a wait for an approver is a notice, a challenge is the reader's to answer, anything else a refusal. */
    const settle = (error: unknown, retry: (confirmationToken: string) => Promise<void>): void => {
        const api = error as Partial<ZarelAPIError>;
        if (api.confirmation !== undefined) {
            setChallenge({ guards: api.confirmation.guards, token: api.confirmation.token, retry });
            return;
        }
        if (api.pendingDecision !== undefined) {
            props.onApprovalRequested?.(api.pendingDecision);
            // A held write raised a request and changed no record: the list of requests is what it made stale, so a read already
            // in flight cannot clear the notice with a list that predates it.
            invalidateChangedRecord(queryClient, undefined);
            setWaiting(true);
            closeDialog();
            return;
        }
        const refused = transitionRefusalOf(error);
        // A request already waits on the field (raised by someone else, or not shown to this reader): said as a wait, not as a failure.
        if (refused.kind === 'waiting') {
            setWaiting(true);
            closeDialog();
            return;
        }
        setRefusal(refused);
    };

    const take = async (offer: Extract<TransitionOffer, { how: 'take' }>, reason: string | undefined, confirmationToken?: string): Promise<void> => {
        const payload = { [props.field]: offer.transition.to, ...(reason ? { reason } : {}) };
        const sent = offer.action !== undefined
            ? await dispatch.mutateAsync({
                actionName: offer.action,
                entity: props.entity,
                recordId: props.recordId,
                params: { payload },
                ...(confirmationToken !== undefined ? { confirmationToken } : {}),
            })
            : await update.mutateAsync({ patch: payload, ...(confirmationToken !== undefined ? { confirmationToken } : {}) });
        props.onTransitioned?.(sent);
        setChallenge(null);
        closeDialog();
    };

    const ask = async (offer: Extract<TransitionOffer, { how: 'ask' }>, reason: string | undefined): Promise<void> => {
        const result = await request.mutateAsync({
            entity_name: props.entity,
            record_id: props.recordId,
            field_name: props.field,
            current_state: currentState,
            requested_transition: offer.transition.to,
            ...(reason ? { reason } : {}),
        });
        props.onApprovalRequested?.(result);
        setWaiting(true);
        closeDialog();
    };

    const handleConfirm = async (reason?: string): Promise<void> => {
        if (!pending) return;
        const offer = pending;
        const run = async (confirmationToken?: string): Promise<void> => (offer.how === 'take' ? await take(offer, reason, confirmationToken) : await ask(offer, reason));
        setSubmitting(true);
        setRefusal(null);
        try {
            await run();
        } catch (error) {
            settle(error, run);
        } finally {
            setSubmitting(false);
        }
    };

    const handleConsent = async (): Promise<void> => {
        if (!challenge) return;
        const { retry, token } = challenge;
        setSubmitting(true);
        try {
            await retry(token);
        } catch (error) {
            setChallenge(null);
            settle(error, retry);
        } finally {
            setSubmitting(false);
        }
    };

    const refusalText = (r: TransitionRefusal): string => {
        switch (r.kind) {
        case 'rule': return r.words ?? t('transitions.refusal.precondition');
        case 'reason_required': return t('transitions.refusal.reasonRequired');
        case 'not_permitted': return t('transitions.refusal.notPermitted');
        case 'conflict': return t('transitions.refusal.conflict');
        case 'waiting': return t('transitions.waitingForApprover');
        case 'precondition': return t('transitions.refusal.precondition');
        case 'not_found': return t('transitions.refusal.notFound');
        case 'generic': return t('transitions.refusal.generic');
        }
    };

    return (
        <>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('transitions.field.groupLabel', { field: wording.fieldLabel(props.entity, props.field) })}>
                {offers.map((offer) => (
                    <button
                        key={`${offer.transition.from}-${offer.transition.to}`}
                        type="button"
                        disabled={waitsOnApprover}
                        className="inline-flex items-center rounded-md border border-input bg-background px-3 py-1 text-sm font-medium hover:bg-accent disabled:opacity-50"
                        onClick={() => { setWaiting(false); setPending(offer); }}
                        aria-label={t('transitions.field.moveLabel', {
                            from: wording.stateLabel(props.entity, props.field, offer.transition.from),
                            to: wording.stateLabel(props.entity, props.field, offer.transition.to),
                        })}
                        data-testid={`field-transition-${offer.transition.to}`}
                        data-how={offer.how}
                    >
                        {t('transitions.transitionTo', { toState: wording.stateLabel(props.entity, props.field, offer.transition.to) })}
                    </button>
                ))}
            </div>
            {isWaiting && <p role="status" data-testid="field-transition-waiting" className="text-sm text-muted-foreground">{t('transitions.waitingForApprover')}</p>}

            {pending && !challenge && (
                <TransitionConfirmDialog
                    open={true}
                    onClose={closeDialog}
                    preview={transitionLine(wording, props.entity, props.field, pending.transition.from, pending.transition.to)}
                    requiresReason={pending.transition.requires_reason === true}
                    mode="request"
                    onConfirm={handleConfirm}
                    serverError={refusal ? { message: refusalText(refusal), ...(refusal.field !== undefined ? { field: refusal.field } : {}), code: refusal.kind } : null}
                />
            )}
            {challenge && (
                <ActionConfirmDialog
                    open={true}
                    onOpenChange={() => { setChallenge(null); }}
                    guards={challenge.guards}
                    submitting={submitting}
                    onConfirm={handleConsent}
                />
            )}
        </>
    );
}
