// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `<EntityActions>` — drop-in.
 *
 * Reads `actionTools` filtered for the current entity from the surrounding
 * `<EntityProvider>` (auto-mounts one if absent, like `<EntityFormProvider>`), separated by verb
 * on `recordId` (`useActions`): a record's panel offers `read`/`update`/`delete`, the entity's
 * `create`/`list`.
 * Renders one button per action, and one button opening a picker where several actions cover one
 * verb, because the operator is the one who chooses between them. What a click does is the
 * verb's:
 *
 *  - `create`, `update` — opens the action's form, which is its verb's form (`<ActionFormDialog>`).
 *    With no input a `create` is refused on each required field and an `update` changes nothing: a
 *    button that is offered and fails is what `<EntityForm>` was made to stop offering.
 *  - `delete` — opens the internal `<ActionConfirmDialog>`.
 *  - `read`, `list` — dispatches directly: neither takes an input.
 *
 * The client no longer pre-empts a server confirmation. Whether a write needs a
 * human is decided by a `confirm` guard against the actual write — a condition
 * the catalog cannot evaluate ahead of time — and surfaces as a 409
 * `confirmation_required` carrying every fired guard's prompt and one consent
 * token. The retired risk flag let the catalog claim an answer it did not have:
 * it fired on every dispatch of a "risky" action and never on a risky VALUE.
 *
 * The `delete`-verb dialog below is an OPTIMISTIC local default; the server
 * challenge is the real gate, and both run through the same dialog. A 409 is
 * NOT surfaced to `onError` — it is a request for consent, not a failure, and
 * reporting it would pop a "could not execute" toast beside the dialog asking
 * the operator to proceed.
 *
 * Errors keep the dialog open with an inline alert and stay until the consumer
 * dismisses or retries. A refusal of a form's write goes to the form, which says it on the field.
 */

import * as React from 'react';
import type {
    UserVisibleActionTool,
    ZarelAPIError,
    ActionDispatchSuccessResponse,
    ConfirmationChallenge,
    RecordResponse,
} from '@zarel-ai/sdk';
import { EntityProvider } from '../context/entity-provider.js';
import { useEntityContext, useOptionalEntityContext } from '../context/entity-context.js';
import { useI18n } from '../i18n/use-i18n.js';
import { defaultServerErrorMapper } from '../server-errors/default-mapper.js';
import type { ServerErrorMapper } from '../server-errors/types.js';
import type { SubmitFn } from '../forms/submit-fn.js';
import { useActions } from './use-actions.js';
import { useDispatchAction, type DispatchActionVariables } from './use-dispatch-action.js';
import { ActionConfirmDialog } from './action-confirm-dialog.js';
import { ActionFormDialog } from './action-form-dialog.js';
import { ActionPickerDialog } from './action-picker-dialog.js';

type ActionVerb = UserVisibleActionTool['verb'];

export interface EntityActionsProps {
    /** Entity name from the catalog. */
    entity: string;
    /** When supplied, forwarded as `record_id` on dispatch. When omitted, entity-level. */
    recordId?: string | number;
    /** Narrows the panel to these verbs. When omitted, every verb `recordId` allows. */
    verbs?: ReadonlyArray<ActionVerb>;
    /**
     * The fields the form of a `create` or `update` action offers, for a host that knows what the
     * actor's grant narrows them to. When omitted, the fields the action declares it writes (its
     * `writes`) but the computed ones: this package may import no `@zarel-ai/*` (ADR-0093), so
     * it cannot read `verbInputFields` and the grant, and a host that can passes this.
     */
    inputFieldsFor?: (action: UserVisibleActionTool) => ReadonlyArray<string>;
    /** Drops the panel's heading, for a table cell or a toolbar. */
    inline?: boolean;
    /** Optional callback fired on successful dispatch. */
    onSuccess?: (result: ActionDispatchSuccessResponse, action: UserVisibleActionTool) => void;
    /** Optional callback fired on dispatch error. */
    onError?: (err: ZarelAPIError, action: UserVisibleActionTool) => void;
    /** Optional CSS class on the panel root. */
    className?: string;
}

function shouldConfirm(action: UserVisibleActionTool): boolean {
    return action.verb === 'delete';
}

function formModeOf(action: UserVisibleActionTool): 'create' | 'update' | null {
    return action.verb === 'create' || action.verb === 'update' ? action.verb : null;
}

function buttonClass(verb: ActionVerb): string {
    return `inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium ${
        verb === 'delete'
            ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
            : 'bg-primary text-primary-foreground hover:bg-primary/90'
    } disabled:opacity-50`;
}

/** What a form's pending submit is told when the operator cancels the challenge it provoked. */
const CONFIRMATION_DECLINED = Symbol('confirmation-declined');

/** The panel's actions in catalogue order, one group per verb. */
function groupByVerb(actions: ReadonlyArray<UserVisibleActionTool>): ReadonlyArray<ReadonlyArray<UserVisibleActionTool>> {
    const groups = new Map<ActionVerb, UserVisibleActionTool[]>();
    for (const action of actions) {
        const group = groups.get(action.verb);
        if (group) group.push(action);
        else groups.set(action.verb, [action]);
    }
    return [...groups.values()];
}

/**
 * A server challenge, held together with the EXACT variables that provoked it.
 * The consenting retry must re-send the request as submitted — the token binds
 * the payload as REQUESTED — so the replay reads from here rather than rebuilding
 * the body from current state.
 */
interface PendingConfirmation {
    action: UserVisibleActionTool;
    vars: DispatchActionVariables;
    challenge: ConfirmationChallenge;
}

interface PendingFormSubmit {
    resolve: (result: ActionDispatchSuccessResponse) => void;
    reject: (reason: unknown) => void;
}

function ActionButton({ action, inFlight, onClick }: {
    action: UserVisibleActionTool;
    inFlight: boolean;
    onClick: () => void;
}): React.JSX.Element {
    const { t } = useI18n();
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={inFlight}
            aria-label={`${action.name} (${action.verb})`}
            data-testid={`entity-action-button-${action.name}`}
            className={buttonClass(action.verb)}
        >
            {inFlight ? t('actions.dispatching') : (action.description ?? action.name)}
        </button>
    );
}

function EntityActionsInner(props: EntityActionsProps): React.JSX.Element | null {
    const { t } = useI18n();
    const { actions: panelActions } = useActions(props.entity, props.recordId);
    const { fields } = useEntityContext();
    const dispatch = useDispatchAction();
    const [openAction, setOpenAction] = React.useState<UserVisibleActionTool | null>(null);
    const [formAction, setFormAction] = React.useState<UserVisibleActionTool | null>(null);
    const [picking, setPicking] = React.useState<ReadonlyArray<UserVisibleActionTool> | null>(null);
    const [pending, setPending] = React.useState<PendingConfirmation | null>(null);
    // The form's submit, waiting for the dispatch it started. A challenge holds it open: the form
    // stays mounted under the challenge dialog with what the operator typed, and it is told the
    // outcome once they have consented or cancelled.
    const formSubmit = React.useRef<PendingFormSubmit | null>(null);

    /**
     * What an action's form offers: the host's narrowing when it gives one, else the fields the
     * action declares it writes but the computed ones. Read off `writes` rather than off the
     * loaded fields, so an action is not withheld while the entity's fields are still loading.
     */
    const offeredFieldsOf = (action: UserVisibleActionTool): ReadonlyArray<string> =>
        props.inputFieldsFor?.(action) ?? action.writes.filter((name) => !fields.get(name)?.compute);

    const verbs = props.verbs;
    // A form action whose form would offer nothing is not offered: Save could write nothing the
    // action takes, as an `owner` holding a client's descriptive grant would find in `suspend_client`.
    const actions = (verbs === undefined ? panelActions : panelActions.filter((action) => verbs.includes(action.verb)))
        .filter((action) => formModeOf(action) === null || offeredFieldsOf(action).length > 0);

    if (actions.length === 0) {
        return null;
    }

    /**
     * The one dispatch path. A 409 carrying a challenge is not an error: it is
     * captured as `pending` (so the dialog can show every prompt) and the
     * mutation's error state is cleared, or the operator would be asked to
     * confirm underneath an alert saying the dispatch failed.
     */
    const runDispatch = async (vars: DispatchActionVariables, action: UserVisibleActionTool): Promise<void> => {
        try {
            const result = await dispatch.mutateAsync(vars);
            props.onSuccess?.(result, action);
            setOpenAction(null);
            setPending(null);
            formSubmit.current?.resolve(result);
            formSubmit.current = null;
        } catch (err) {
            const apiError = err as ZarelAPIError;
            if (apiError.confirmation) {
                setPending({ action, vars, challenge: apiError.confirmation });
                dispatch.reset();
                return;
            }
            props.onError?.(apiError, action);
            // The form says what was refused, on the field it was refused for. Without a form,
            // keep any open dialog open so the operator can retry or cancel.
            if (formSubmit.current) {
                setPending(null);
                dispatch.reset();
                formSubmit.current.reject(err);
                formSubmit.current = null;
            }
        }
    };

    const submitForm = async (action: UserVisibleActionTool, { payload }: Parameters<SubmitFn>[0]): Promise<RecordResponse> => {
        const result = await new Promise<ActionDispatchSuccessResponse>((resolve, reject) => {
            formSubmit.current = { resolve, reject };
            void runDispatch({
                actionName: action.name,
                entity: action.entity,
                recordId: props.recordId ?? null,
                params: { payload },
            }, action);
        });
        return result.data as RecordResponse;
    };

    const formErrorMapper: ServerErrorMapper = (err) => (
        err === CONFIRMATION_DECLINED
            ? { message: t('actions.confirmationDeclined') }
            : defaultServerErrorMapper(err)
    );

    const hiddenFieldsOf = (action: UserVisibleActionTool): string[] => {
        const offered = new Set(offeredFieldsOf(action));
        return Array.from(fields.values()).filter((field) => !offered.has(field.name)).map((field) => field.name);
    };

    const handleClick = async (action: UserVisibleActionTool): Promise<void> => {
        if (formModeOf(action) !== null) {
            setFormAction(action);
            return;
        }
        if (shouldConfirm(action)) {
            setOpenAction(action);
            return;
        }
        // Direct dispatch path (no local pre-confirmation).
        await runDispatch({
            actionName: action.name,
            entity: action.entity,
            recordId: props.recordId ?? null,
        }, action);
    };

    const handleConfirm = async (): Promise<void> => {
        // In challenge mode the retry replays the ORIGINAL variables verbatim,
        // plus the token: any edit makes it a different write, which the floor
        // challenges again by design.
        if (pending) {
            await runDispatch({ ...pending.vars, confirmationToken: pending.challenge.token }, pending.action);
            return;
        }
        if (!openAction) return;
        await runDispatch({
            actionName: openAction.name,
            entity: openAction.entity,
            recordId: props.recordId ?? null,
        }, openAction);
    };

    const dialogAction = pending?.action ?? openAction;

    const formMode = formAction === null ? null : formModeOf(formAction);

    const pickLabel: Record<ActionVerb, string> = {
        create: t('actions.pickVerb.create'),
        read: t('actions.pickVerb.read'),
        update: t('actions.pickVerb.update'),
        delete: t('actions.pickVerb.delete'),
        list: t('actions.pickVerb.list'),
    };

    const headerLabel = props.recordId === undefined ? t('actions.entityPanelHeader') : t('actions.panelHeader');

    return (
        <section
            aria-label={headerLabel}
            className={props.className}
            data-testid="entity-actions-panel"
        >
            {props.inline ? null : (
                <h3 className="text-sm font-medium text-muted-foreground">{headerLabel}</h3>
            )}
            <div className={props.inline ? 'flex flex-wrap gap-2' : 'mt-2 flex flex-wrap gap-2'}>
                {groupByVerb(actions).map((group) => {
                    const [first] = group;
                    if (first === undefined) return null;
                    if (group.length === 1) {
                        return (
                            <ActionButton
                                key={first.name}
                                action={first}
                                inFlight={dispatch.dispatching === first.name}
                                onClick={() => { void handleClick(first); }}
                            />
                        );
                    }
                    return (
                        <button
                            key={first.verb}
                            type="button"
                            onClick={() => setPicking(group)}
                            data-testid={`entity-action-picker-${first.verb}`}
                            className={buttonClass(first.verb)}
                        >
                            {pickLabel[first.verb]}
                        </button>
                    );
                })}
            </div>

            {picking && (
                <ActionPickerDialog onClose={() => setPicking(null)}>
                    {picking.map((action) => (
                        <ActionButton
                            key={action.name}
                            action={action}
                            inFlight={dispatch.dispatching === action.name}
                            onClick={() => {
                                setPicking(null);
                                void handleClick(action);
                            }}
                        />
                    ))}
                </ActionPickerDialog>
            )}

            {formAction && formMode && (
                <ActionFormDialog
                    action={formAction}
                    mode={formMode}
                    {...(formMode === 'update' && props.recordId !== undefined ? { recordId: props.recordId } : {})}
                    hiddenFields={hiddenFieldsOf(formAction)}
                    submitFn={(input) => submitForm(formAction, input)}
                    onServerError={formErrorMapper}
                    // Not while its dispatch is out: what comes back has only this form to tell.
                    onClose={() => { if (formSubmit.current === null) setFormAction(null); }}
                />
            )}

            {dialogAction && (
                <ActionConfirmDialog
                    open={Boolean(dialogAction)}
                    onOpenChange={(next) => {
                        if (!next) {
                            setOpenAction(null);
                            setPending(null);
                            formSubmit.current?.reject(CONFIRMATION_DECLINED);
                            formSubmit.current = null;
                        }
                    }}
                    action={dialogAction}
                    onConfirm={handleConfirm}
                    {...(pending ? { guards: pending.challenge.guards } : {})}
                    serverError={dispatch.error}
                    submitting={dispatch.dispatching === dialogAction.name}
                />
            )}
        </section>
    );
}

/**
 * Drop-in actions panel. Auto-mounts `<EntityProvider>` if absent / mismatched.
 */
export function EntityActions(props: EntityActionsProps): React.JSX.Element | null {
    return (
        <ScopedEntityActions {...props} />
    );
}

function ScopedEntityActions(props: EntityActionsProps): React.JSX.Element | null {
    // Try to read the existing context; if absent or mismatched, mount our own.
    // `useOptionalEntityContext` instead of `useEntityContext()` in a try/catch:
    // the throwing variant inside try/catch is a Rules-of-Hooks violation, and the
    // non-throwing one was written FOR this — see its docstring in entity-context.ts.
    const outer = useOptionalEntityContext();
    if (outer && outer.entity === props.entity) {
        return <EntityActionsInner {...props} />;
    }
    return (
        <EntityProvider entity={props.entity}>
            <EntityActionsInner {...props} />
        </EntityProvider>
    );
}
