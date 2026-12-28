// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Internal `<ActionFormDialog>`. NOT exported.
 *
 * The form of a `create` or `update` action, which is its verb's form: `<EntityForm>` over the
 * fields the verb takes, submitted under the action's name. An action declares no input of its own.
 * It is an alias of one `(entity, verb)`, and the MCP tool of the same name takes that
 * verb's input too.
 */

import * as React from 'react';
import type { UserVisibleActionTool } from '@zarel-ai/sdk';
import { useI18n } from '../i18n/use-i18n.js';
import { usePrimitives } from '../provider/index.js';
import { EntityForm } from '../forms/entity-form.js';
import type { SubmitFn } from '../forms/submit-fn.js';
import type { ServerErrorMapper } from '../server-errors/types.js';

export interface ActionFormDialogProps {
    action: UserVisibleActionTool;
    mode: 'create' | 'update';
    recordId?: string | number;
    /** Every field of the entity this form does not offer. */
    hiddenFields: string[];
    submitFn: SubmitFn;
    onServerError: ServerErrorMapper;
    onClose: () => void;
}

export function ActionFormDialog(props: ActionFormDialogProps): React.JSX.Element {
    const { Dialog, DialogContent, DialogHeader, DialogTitle } = usePrimitives();
    const { t } = useI18n();
    return (
        <Dialog open onOpenChange={(next) => { if (!next) props.onClose(); }}>
            <DialogContent closeLabel={t('common.close')}>
                <DialogHeader>
                    <DialogTitle>{props.action.description ?? props.action.name}</DialogTitle>
                </DialogHeader>
                <EntityForm
                    entity={props.action.entity}
                    mode={props.mode}
                    {...(props.recordId !== undefined ? { recordId: props.recordId } : {})}
                    hiddenFields={props.hiddenFields}
                    submitFn={props.submitFn}
                    // A governed field offers only the transitions this action takes.
                    action={props.action.name}
                    onServerError={props.onServerError}
                    onSuccess={props.onClose}
                    // A create may take nothing: every field optional, defaulted or written by the
                    // contract. An update that edits nothing writes nothing, so it waits for an edit.
                    submitWhenPristine={props.mode === 'create'}
                />
            </DialogContent>
        </Dialog>
    );
}
