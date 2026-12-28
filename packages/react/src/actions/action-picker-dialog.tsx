// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Internal `<ActionPickerDialog>`. NOT exported.
 *
 * Where several actions cover one verb the operator picks one: nothing in the contract says
 * which of them this write is, and a default would be a decision no one took.
 */

import * as React from 'react';
import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';

export interface ActionPickerDialogProps {
    onClose: () => void;
    /** One button per action. */
    children: React.ReactNode;
}

export function ActionPickerDialog(props: ActionPickerDialogProps): React.JSX.Element {
    const { Dialog, DialogContent, DialogHeader, DialogTitle } = usePrimitives();
    const { t } = useI18n();
    return (
        <Dialog open onOpenChange={(next) => { if (!next) props.onClose(); }}>
            <DialogContent closeLabel={t('common.close')}>
                <DialogHeader>
                    <DialogTitle>{t('actions.pickTitle')}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-2" data-testid="entity-action-picker-options">
                    {props.children}
                </div>
            </DialogContent>
        </Dialog>
    );
}
