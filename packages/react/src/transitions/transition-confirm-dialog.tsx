// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Internal `<TransitionConfirmDialog>` — shared confirmation modal used by
 * `<FieldTransitions>` (request mode) and `<ApprovalRequestQueue>`
 * (resolve mode). NOT exported from the package public surface.
 *
 * Modes:
 *   - 'request' — confirm an approval request (textarea = reason)
 *   - 'resolve-approve' — confirm approval of a HITL request (textarea = notes, optional)
 *   - 'resolve-reject' — confirm rejection of a HITL request (textarea = notes, optional)
 *
 * The textarea is required when `requiresReason: true` (only meaningful for
 * the 'request' mode in V1; resolve modes always treat decision_notes as
 * optional). Server `reason_required` 400 is mapped to a textarea-level
 * error via the `serverError` prop.
 */

import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { usePrimitives } from '../provider/index.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { useI18n } from '../i18n/use-i18n.js';

export interface TransitionConfirmDialogProps {
    open: boolean;
    onClose: () => void;
    /** What is being decided, as one line: a transition (`from → to`), or a held write. */
    preview: string;
    requiresReason: boolean;
    mode: 'request' | 'resolve-approve' | 'resolve-reject';
    onConfirm: (text?: string) => Promise<void>;
    /** Server-side error to surface as a top-of-dialog alert (not field-level). */
    serverError?: { message: string; code?: string; field?: string } | null;
}

export function TransitionConfirmDialog(props: TransitionConfirmDialogProps): React.JSX.Element {
    const { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } = usePrimitives();
    const { t } = useI18n();
    const [text, setText] = React.useState('');
    const [submitting, setSubmitting] = React.useState(false);
    const [localError, setLocalError] = React.useState<string | null>(null);

    // A dialog that opens, or turns to another decision while open, starts clean in the render that shows it.
    const [shown, setShown] = React.useState({ open: props.open, preview: props.preview, mode: props.mode });
    if (shown.open !== props.open || shown.preview !== props.preview || shown.mode !== props.mode) {
        setShown({ open: props.open, preview: props.preview, mode: props.mode });
        if (props.open) {
            setText('');
            setSubmitting(false);
            setLocalError(null);
        }
    }

    const trimmed = text.trim();
    const reasonMissing = props.requiresReason && trimmed.length === 0;
    const submitDisabled = submitting || reasonMissing;

    const title = ((): string => {
        switch (props.mode) {
        case 'resolve-approve': return t('transitions.approve.confirmTitle');
        case 'resolve-reject': return t('transitions.reject.confirmTitle');
        default: return t('transitions.confirm.title');
        }
    })();

    const textareaLabel = props.mode === 'request'
        ? t('transitions.reason.label')
        : t('transitions.decisionNotes.label');
    const placeholder = props.mode === 'request'
        ? t('transitions.reason.placeholder')
        : t('transitions.decisionNotes.placeholder');

    const handleSubmit = React.useCallback(async () => {
        if (submitDisabled) return;
        setSubmitting(true);
        setLocalError(null);
        try {
            await props.onConfirm(trimmed.length > 0 ? trimmed : undefined);
            // Parent decides whether to close on success — don't auto-close here.
        } catch (err) {
            const message = thrownTextOf(err);
            setLocalError(message);
            setSubmitting(false);
        }
    }, [props, submitDisabled, trimmed]);

    const serverFieldError = props.serverError && props.serverError.field === 'reason'
        ? props.serverError.message
        : null;
    const serverTopError = props.serverError && !serverFieldError
        ? props.serverError.message
        : null;

    return (
        <Dialog
            open={props.open}
            onOpenChange={(next) => {
                if (!next && !submitting) props.onClose();
            }}
        >
            <DialogContent closeLabel={t('common.close')}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>
                        <span data-testid="transition-confirm-preview">
                            {props.preview}
                        </span>
                    </DialogDescription>
                </DialogHeader>

                {(localError || serverTopError) && (
                    <InlineAlert>{localError ?? serverTopError}</InlineAlert>
                )}

                <div className="grid gap-2">
                    <label className="text-sm font-medium">
                        {textareaLabel}
                        {props.requiresReason && (
                            <span aria-hidden="true" className="ml-1 text-destructive">*</span>
                        )}
                    </label>
                    <textarea
                        className="min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={text}
                        placeholder={placeholder}
                        onChange={(e) => setText(e.target.value)}
                        disabled={submitting}
                        data-testid="transition-confirm-textarea"
                        aria-invalid={Boolean(serverFieldError)}
                        aria-describedby={serverFieldError ? 'transition-reason-error' : undefined}
                    />
                    {reasonMissing && !serverFieldError && (
                        <p className="text-xs text-muted-foreground">{t('transitions.reason.requiredHint')}</p>
                    )}
                    {serverFieldError && (
                        <p id="transition-reason-error" className="text-xs text-destructive">
                            {serverFieldError}
                        </p>
                    )}
                </div>

                <DialogFooter>
                    <button
                        type="button"
                        onClick={props.onClose}
                        disabled={submitting}
                        className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent"
                        data-testid="transition-confirm-cancel"
                    >
                        {t('transitions.confirm.cancel')}
                    </button>
                    <button
                        type="button"
                        onClick={() => { void handleSubmit(); }}
                        disabled={submitDisabled}
                        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                        data-testid="transition-confirm-submit"
                    >
                        {t('transitions.confirm.submit')}
                    </button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
