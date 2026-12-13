// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Public `<FieldTransitions>` — primitive component that renders one button
 * per available transition for `(entity, recordId, field)` based on the
 * record's current state.
 *
 * Reads:
 *   - `useEntityContext().transitionTools` to find the (entity, field) tool
 *     descriptor — pre-filtered by trio-coupled visibility.
 *   - `useEntityRecord(entity, recordId)` to obtain the record's current
 *     state value of the field.
 *
 * Renders:
 *   - One `<button>` per `transitions[]` entry whose `from` matches the
 *     record's current state, labelled `→ <to>`.
 *   - Click → opens `<TransitionConfirmDialog>` with `requiresReason`
 *     derived from the matching transition.
 *   - On submit, calls `useCreateApprovalRequest()` and surfaces the
 *     server's `reason_required` error mapped to the textarea.
 *   - Renders nothing when no candidate transitions (silent absence).
 */

import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import type { Transition, ZarelAPIError } from '@zarel-ai/sdk';
import { useEntityContext } from '../context/entity-context';
import { useEntityRecord } from '../records/use-entity-record';
import { useI18n } from '../i18n/use-i18n';
import { useCreateApprovalRequest } from './hooks/use-create-approval-request';
import { TransitionConfirmDialog } from './transition-confirm-dialog';

export interface FieldTransitionsProps {
    entity: string;
    recordId: number;
    field: string;
    /** Optional callback invoked after a successful approval request. */
    onApprovalRequested?: (result: unknown) => void;
}

export function FieldTransitions(props: FieldTransitionsProps): React.JSX.Element | null {
    const ctx = useEntityContext();
    const { t } = useI18n();
    const recordQuery = useEntityRecord(props.entity, props.recordId);

    const [pendingTransition, setPendingTransition] = React.useState<Transition | null>(null);
    const mutation = useCreateApprovalRequest();

    const tool = ctx.transitionTools.find((t) => t.field_name === props.field);
    if (!tool) return null;

    // Resolve current state from the record. Until the record loads, render
    // nothing (no flash of buttons).
    const recordData = (recordQuery.data ?? {}) as Record<string, unknown>;
    const currentState = typeof (Object.prototype.hasOwnProperty.call(recordData, props.field) ? recordData[props.field] : undefined) === 'string'
        ? ((Object.prototype.hasOwnProperty.call(recordData, props.field) ? recordData[props.field] : undefined) as string)
        : (Object.prototype.hasOwnProperty.call(recordData, props.field) ? recordData[props.field] : undefined) != null ? String((Object.prototype.hasOwnProperty.call(recordData, props.field) ? recordData[props.field] : undefined)) : null;
    if (currentState === null) return null;

    const candidates = tool.transitions.filter((t) => t.from === currentState);
    if (candidates.length === 0) return null;

    const closeDialog = (): void => {
        setPendingTransition(null);
        mutation.reset();
    };

    const handleConfirm = async (text?: string): Promise<void> => {
        if (!pendingTransition) return;
        // Server derives `required_roles` from the contract's matching transitions'
        // `approve` grants (catalog-driven, ADR-0002), and the instance from
        // (entity, record_id, field). This comment claimed the second one long before it was
        // true: the key was sent as `''` and stored verbatim into a `UUID NOT NULL` column.
        // It is refused by name now, so it is gone from the body — and
        // `ApprovalRequestCreateBody` no longer declares it, which is what makes its absence
        // a compile-time fact rather than a comment.
        const body = {
            entity_name: props.entity,
            record_id: props.recordId,
            field_name: props.field,
            current_state: currentState,
            requested_transition: pendingTransition.to,
            ...(text ? { reason: text } : {}),
        };
        const result = await mutation.mutateAsync(body);
        props.onApprovalRequested?.(result);
        closeDialog();
    };

    const apiError = mutation.error as ZarelAPIError | Error | undefined;
    const serverError = apiError
        ? {
            message: thrownTextOf(apiError),
            code: (apiError as ZarelAPIError).code,
            field: (apiError as ZarelAPIError).field,
        }
        : null;

    return (
        <>
            <div className="flex flex-wrap gap-2" role="group" aria-label={`Transitions for ${props.field}`}>
                {candidates.map((transition) => (
                    <button
                        key={`${transition.from}-${transition.to}`}
                        type="button"
                        className="inline-flex items-center rounded-md border border-input bg-background px-3 py-1 text-sm font-medium hover:bg-accent"
                        onClick={() => setPendingTransition(transition)}
                        aria-label={`Move ${transition.from} to ${transition.to}`}
                        data-testid={`field-transition-${transition.to}`}
                    >
                        {t('transitions.transitionTo', { toState: transition.to })}
                    </button>
                ))}
            </div>

            {pendingTransition && (
                <TransitionConfirmDialog
                    open={true}
                    onClose={closeDialog}
                    preview={`${pendingTransition.from} → ${pendingTransition.to}`}
                    requiresReason={pendingTransition.requires_reason === true}
                    mode="request"
                    onConfirm={handleConfirm}
                    serverError={serverError}
                />
            )}
        </>
    );
}
