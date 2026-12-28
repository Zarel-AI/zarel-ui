// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <StateMachineForm>.
 *
 * Composes StateMachineViewer (editable) + a side panel for add-state,
 * add-transition, delete-state, configure-transition-roles. Submit
 * persists via the provider's submitFn (typically the entity field PATCH
 * route).
 */
import * as React from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { usePrimitives } from '../provider/use-primitives.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { StateMachineViewer } from '../graph/state-machine-viewer.js';
import {
    StateMachineFormProvider,
    useStateMachineForm,
    type StateMachineSubmitFn,
} from './state-machine-form-provider.js';
import type { StateMachineEdit, StateEdit, TransitionEdit } from './types.js';

export interface StateMachineFormProps {
    readonly entity: string;
    readonly field: string;
    readonly initialValue: StateMachineEdit;
    readonly submitFn?: StateMachineSubmitFn;
    readonly onSuccess?: (saved: StateMachineEdit) => void;
    readonly onCancel?: () => void;
    /**
     * Caller asserts a state has no in-flight records
     * referencing it. If this returns false, the form refuses the delete.
     */
    readonly canDeleteState?: (stateName: string) => boolean;
}

export function StateMachineForm(props: StateMachineFormProps): React.ReactElement {
    return (
        <StateMachineFormProvider {...props}>
            <StateMachineFormBody {...props} />
        </StateMachineFormProvider>
    );
}

function StateMachineFormBody(props: StateMachineFormProps): React.ReactElement {
    const { t } = useI18n();
    const { Button, Input } = usePrimitives();
    const ctx = useStateMachineForm();

    const [newStateName, setNewStateName] = React.useState('');
    const [newTransitionFrom, setNewTransitionFrom] = React.useState('');
    const [newTransitionTo, setNewTransitionTo] = React.useState('');

    const onAddState = (): void => {
        if (!newStateName) return;
        const next: StateEdit = { name: newStateName, i18n: { en: { label: newStateName } } } as StateEdit;
        ctx.setValue((cur) => ({ ...cur, states: [...cur.states, next] }));
        setNewStateName('');
    };

    const onAddTransition = (): void => {
        if (!newTransitionFrom || !newTransitionTo) return;
        const next: TransitionEdit = {
            id: `${newTransitionFrom}__${newTransitionTo}`,
            from: newTransitionFrom,
            to: newTransitionTo,
        };
        ctx.setValue((cur) => ({ ...cur, transitions: [...cur.transitions, next] }));
        setNewTransitionFrom('');
        setNewTransitionTo('');
    };

    const onDeleteState = (name: string): void => {
        if (props.canDeleteState && !props.canDeleteState(name)) {
            alert(t('stateMachines.deleteRefused' as never) || 'Cannot delete: state referenced by in-flight records.');
            return;
        }
        ctx.setValue((cur) => ({
            ...cur,
            states: cur.states.filter((s) => s.name !== name),
            transitions: cur.transitions.filter((tr) => tr.from !== name && tr.to !== name),
        }));
    };

    return (
        <div
            data-testid={`state-machine-form-${props.entity}-${props.field}`}
            className="grid gap-4"
            style={{ gridTemplateColumns: '2fr 1fr' }}
        >
            <section aria-label={t('stateMachines.viewer.label' as never) || 'State machine viewer'} className="flex flex-col gap-3">
                {ctx.draftRecovery.revoked && (
                    <aside role="alert" data-testid="state-machine-form-draft-recovery" className="rounded-md border border-destructive/50 bg-destructive/5 p-4 flex flex-col gap-2">
                        <p className="text-sm">{t('stateMachines.draftRecovery.body' as never) || 'Authorisation revoked. Your edits are preserved.'}</p>
                        <Button type="button" onClick={() => void ctx.draftRecovery.copyToClipboard()}>
                            {t('stateMachines.draftRecovery.copy' as never) || 'Copy to clipboard'}
                        </Button>
                    </aside>
                )}
                <div className="rounded-md border bg-muted/30">
                    <StateMachineViewer
                        entity={props.entity}
                        field={props.field}
                        value={ctx.value}
                        onLayoutChange={(layout) => ctx.setValue((cur) => ({ ...cur, layout }))}
                    />
                </div>
            </section>
            <aside
                aria-label={t('stateMachines.sidePanel.label' as never) || 'Side panel'}
                data-testid="state-machine-form-side-panel"
                className="flex flex-col gap-4"
            >
                <fieldset className="flex flex-col gap-2 rounded-md border p-3">
                    <legend className="px-1 text-sm font-medium">{t('stateMachines.section.addState' as never) || 'Add state'}</legend>
                    <Input
                        value={newStateName}
                        onChange={(e) => setNewStateName((e.target as HTMLInputElement).value)}
                        placeholder={t('stateMachines.field.stateName' as never) || 'snake_case_name'}
                        data-testid="state-machine-form-new-state"
                    />
                    <Button type="button" variant="outline" onClick={onAddState} data-testid="state-machine-form-add-state">
                        {t('stateMachines.action.addState' as never) || 'Add state'}
                    </Button>
                </fieldset>

                <fieldset className="flex flex-col gap-2 rounded-md border p-3">
                    <legend className="px-1 text-sm font-medium">{t('stateMachines.section.addTransition' as never) || 'Add transition'}</legend>
                    <Input
                        value={newTransitionFrom}
                        onChange={(e) => setNewTransitionFrom((e.target as HTMLInputElement).value)}
                        placeholder={t('stateMachines.field.from' as never) || 'from state'}
                    />
                    <Input
                        value={newTransitionTo}
                        onChange={(e) => setNewTransitionTo((e.target as HTMLInputElement).value)}
                        placeholder={t('stateMachines.field.to' as never) || 'to state'}
                    />
                    <Button type="button" variant="outline" onClick={onAddTransition} data-testid="state-machine-form-add-transition">
                        {t('stateMachines.action.addTransition' as never) || 'Add transition'}
                    </Button>
                </fieldset>

                <fieldset className="flex flex-col gap-2 rounded-md border p-3">
                    <legend className="px-1 text-sm font-medium">{t('stateMachines.section.states' as never) || 'States'}</legend>
                    <ul data-testid="state-machine-form-state-list" className="flex flex-col gap-1.5">
                        {ctx.value.states.length === 0 && (
                            <li className="text-xs opacity-60">—</li>
                        )}
                        {ctx.value.states.map((s) => (
                            <li key={s.name} className="flex items-center justify-between gap-2 rounded border bg-muted/30 px-2 py-1">
                                <code className="text-xs">{s.name}</code>
                                <Button type="button" variant="outline" onClick={() => onDeleteState(s.name)} data-testid={`state-machine-form-delete-${s.name}`}>
                                    {t('stateMachines.action.delete' as never) || 'Delete'}
                                </Button>
                            </li>
                        ))}
                    </ul>
                </fieldset>

                {ctx.serverError && <InlineAlert>{ctx.serverError.message}</InlineAlert>}

                <div data-actions className="mt-2 flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={ctx.cancel} disabled={ctx.isSubmitting} data-testid="state-machine-form-cancel">
                        {t('stateMachines.cancel' as never) || 'Cancel'}
                    </Button>
                    <Button type="button" onClick={() => { ctx.submit().catch(() => undefined); }} disabled={ctx.isSubmitting} data-testid="state-machine-form-submit">
                        {ctx.isSubmitting ? (t('stateMachines.submitting' as never) || 'Saving…') : (t('stateMachines.save' as never) || 'Save')}
                    </Button>
                </div>
            </aside>
        </div>
    );
}
