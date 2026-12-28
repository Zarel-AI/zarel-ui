// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Internal `<ActionConfirmDialog>`. NOT exported.
 *
 * Shared confirmation modal used by `<EntityActions>` in two modes:
 *
 *   - LOCAL (no `guards`) — the optimistic `delete`-verb default:
 *     the action's description.
 *   - CHALLENGE (`guards` supplied) — the server's own gate. A `confirm` guard
 *     answered `409 confirmation_required` with every guard that fired and ONE
 *     consent token bound to the whole set.
 *
 * In CHALLENGE mode EVERY prompt is rendered. Showing one and consenting for all
 * is the failure this shape exists to prevent: the token covers the set, so a
 * hidden prompt is a condition the operator signed for without seeing.
 *
 * Built on the `Dialog` primitive supplied via `<PrimitivesProvider>`.
 */

import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import type { UserVisibleActionTool, ZarelAPIError, ConfirmationGuard } from '@zarel-ai/sdk';
import { usePrimitives } from '../provider/index.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { useI18n } from '../i18n/use-i18n.js';

export interface ActionConfirmDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The action a LOCAL confirmation describes. A challenge states its own prompts, and may answer a plain update. */
    action?: UserVisibleActionTool;
    /** Called when the operator clicks Confirm. Resolved when dispatch succeeds. */
    onConfirm: () => Promise<void>;
    /**
     * Every `confirm` guard the server reported. Supplying this
     * switches the dialog into CHALLENGE mode: all prompts rendered, nothing collected.
     */
    guards?: readonly ConfirmationGuard[];
    /** Server-side error to surface as inline alert. */
    serverError?: ZarelAPIError | null;
    /** Currently dispatching: disables Confirm and shows loading copy. */
    submitting?: boolean;
}

export function ActionConfirmDialog(props: ActionConfirmDialogProps): React.JSX.Element {
    const { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } = usePrimitives();
    const { t } = useI18n();
    const submitting = Boolean(props.submitting);
    const challenge = props.guards && props.guards.length > 0 ? props.guards : null;

    const handleConfirm = async (): Promise<void> => {
        if (submitting) return;
        await props.onConfirm();
    };

    const errorMessage = props.serverError
        ? `${t('actions.dispatchErrorPrefix')}${thrownTextOf(props.serverError)}`
        : null;

    return (
        <Dialog
            open={props.open}
            onOpenChange={(next) => {
                if (!next && !submitting) props.onOpenChange(false);
            }}
        >
            <DialogContent closeLabel={t('common.close')}>
                <DialogHeader>
                    <DialogTitle>
                        {challenge
                            ? t('actions.confirmChallengeTitle')
                            : `${t('actions.confirmTitle')}: ${props.action?.description ?? props.action?.name ?? ''}`}
                    </DialogTitle>
                    <DialogDescription>
                        {challenge
                            ? t('actions.confirmChallengeIntro')
                            : (props.action?.description ?? `${props.action?.entity ?? ''}.${props.action?.verb ?? ''}`)}
                    </DialogDescription>
                </DialogHeader>

                {errorMessage && (
                    <InlineAlert>{errorMessage}</InlineAlert>
                )}

                {challenge ? (
                    // Every prompt, verbatim.
                    //
                    // Keyed by POSITION, not by guard name: two guards on one
                    // write can legitimately share a name — an entity check named
                    // exactly like an encoded transition (`<field>__<from>__<to>`) on an
                    // entity that declares that transition. The floor sorts guard names
                    // for the digest but deliberately does NOT dedupe them, since
                    // collapsing `{check, transition}` into `{check}` was the consent
                    // hole. Keying by name here would re-introduce that collapse
                    // in the UI: React would see duplicate keys and may drop one
                    // <li> on re-render, hiding a condition the token still
                    // covers. The list is a fixed snapshot per challenge — never
                    // reordered or filtered — so the index is a stable identity.
                    <ul className="grid gap-2" data-testid="action-confirm-guards">
                        {challenge.map((guard, index) => (
                            <li
                                key={`${index}:${guard.name}`}
                                className="text-sm"
                                data-testid={`action-confirm-guard-${guard.name}`}
                            >
                                {guard.prompt}
                            </li>
                        ))}
                    </ul>
                ) : null}

                <DialogFooter>
                    <button
                        type="button"
                        onClick={() => props.onOpenChange(false)}
                        disabled={submitting}
                        className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent"
                        data-testid="action-confirm-cancel"
                    >
                        {t('actions.cancelButton')}
                    </button>
                    <button
                        type="button"
                        onClick={() => { void handleConfirm(); }}
                        disabled={submitting}
                        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                        data-testid="action-confirm-submit"
                    >
                        {submitting ? t('actions.dispatching') : t('actions.confirmButton')}
                    </button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
