// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Compound provider that orchestrates RHF state, the SDK auto-fetch (update
// mode), mutations, and server-error mapping. Drop-in <EntityForm> is a thin
// wrapper around this provider + a default layout. Spec 013 FR-A02..A11,
// FR-B02, FR-B03, FR-B10, FR-E06.

import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { RecordResponse, FieldToolDefinition, RefLabel } from '@zarel-ai/sdk';
import { ZarelAPIError, type ConfirmationChallenge } from '@zarel-ai/sdk';
import { EntityContext } from '../context/entity-context.js';
import { EntityProvider } from '../context/entity-provider.js';
import { useEntityContext } from '../context/entity-context.js';
import { useFieldConstraintChecker } from '../validation/use-field-constraint-checker.js';
import { useCreateRecord } from '../mutations/use-create-record.js';
import { useConsentedUpdateRecord } from '../mutations/use-update-record.js';
import { ActionConfirmDialog } from '../actions/action-confirm-dialog.js';
import { useEntityRecord } from '../records/use-entity-record.js';
import { defaultServerErrorMapper } from '../server-errors/default-mapper.js';
import { useI18n } from '../i18n/use-i18n.js';
import { verbRequiresNamedAction } from '../context/use-entity-permitted-actions.js';
import { translateIssue } from '../i18n/translate-issue.js';
import type { ServerError, ServerErrorMapper } from '../server-errors/types.js';
import { compileFormSchema } from './compile-form-schema.js';
import { EntityFormContext } from './entity-form-context.js';
import type { EntityFormContextValue } from './entity-form-context.js';
import type { SubmitFn } from './submit-fn.js';
import { chosenTransitionRequiresReason, governedFieldChoices, type GovernedFieldChoices } from './governed-field-choices.js';

export interface EntityFormProviderProps {
    entity: string;
    mode: 'create' | 'update';
    recordId?: string | number;
    initialValues?: Record<string, unknown>;
    readOnlyFields?: string[];
    hiddenFields?: string[];
    validationMode?: 'onSubmit' | 'onBlur' | 'onChange' | 'onTouched' | 'all';
    onSuccess?: (record: RecordResponse) => void;
    onError?: (err: unknown) => void;
    onServerError?: ServerErrorMapper;
    /**
     * Optional mutation override; see {@link SubmitFn}. When omitted, the form
     * uses the default SDK-backed `useCreateRecord` / `useUpdateRecord` path
     * (which also handles react-query cache invalidation). When supplied, the
     * package performs NO automatic cache invalidation — the adopter owns
     * whatever caching strategy they use.
     *
     * @public
     */
    submitFn?: SubmitFn;
    /**
     * The named action this form writes through, when it is one. A governed field then
     * offers only the transitions that name the action: the server takes a transition through a named action
     * only when the transition names it.
     */
    action?: string;
    children: React.ReactNode;
}

function emptyDefaultsForType(type: string): unknown {
    switch (type) {
    case 'string': return '';
    case 'markdown': return '';
    case 'boolean': return false;
    default: return undefined;
    }
}

function composeDefaults(
    fields: FieldToolDefinition[],
    mode: 'create' | 'update',
    initialValues: Record<string, unknown> | undefined,
    fetched: Record<string, unknown> | undefined,
): Record<string, unknown> {
    if (initialValues) return initialValues;
    if (mode === 'update' && fetched) return fetched;
    const out: Record<string, unknown> = {};
    for (const f of fields) out[f.name] = emptyDefaultsForType(f.type);
    return out;
}

function composeCreatePayload(
    fields: FieldToolDefinition[],
    values: FieldValues,
    hidden: ReadonlySet<string>,
    readOnly: ReadonlySet<string>,
): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const f of fields) {
        if (hidden.has(f.name)) continue;
        if (readOnly.has(f.name)) continue;
        if (f.compute) continue;
        // A field left empty is not given: the validator reads `''` as no value, and sending it
        // would have the write boundary judge it as one (an optional email's format, a pattern).
        const value: unknown = (Object.prototype.hasOwnProperty.call(values, f.name) ? values[f.name] : undefined);
        if (value === undefined || value === null || value === '') continue;
        out[f.name] = value;
    }
    return out;
}

function composeUpdatePayload(
    fields: ReadonlyMap<string, FieldToolDefinition>,
    dirtyFields: Record<string, unknown>,
    hidden: ReadonlySet<string>,
    getValues: (name: string) => unknown,
): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(dirtyFields)) {
        if (hidden.has(key)) continue;
        const def = fields.get(key);
        if (def?.compute) continue;
        out[key] = getValues(key);
    }
    return out;
}

function EntityFormProviderInner(props: EntityFormProviderProps): React.JSX.Element {
    const entityCtx = useEntityContext();

    const readOnlyFields = useMemo(
        () => new Set(props.readOnlyFields ?? []),
        [props.readOnlyFields],
    );

    const fieldsList = useMemo(
        () => Array.from(entityCtx.fields.values()),
        [entityCtx.fields],
    );

    const shouldAutoFetch = props.mode === 'update'
        && props.recordId !== undefined
        && props.initialValues === undefined;

    const recordQuery = useEntityRecord(
        props.entity,
        props.recordId ?? '',
        { enabled: shouldAutoFetch },
    );

    const fetchedData = recordQuery.data as Record<string, unknown> | undefined;

    // What the form offers for each state-machine-governed field: none on a create, and on
    // an update only the transitions the actor may take from the record's current value. A transition granted
    // only to the record's `owner` is withheld: nothing this form holds says whether the actor owns
    // the row, and a choice the server refuses is worse than one not offered (`canEntityAction`'s
    // rule for an owner grant on a row verb). The server judges every request either way.
    const currentRecord = props.initialValues ?? fetchedData;
    const governed = useMemo(() => {
        const choices = new Map<string, GovernedFieldChoices>();
        const absent: string[] = [];
        for (const f of fieldsList) {
            const tool = entityCtx.transitionTools.find((candidate) => candidate.field_name === f.name);
            const current = currentRecord !== undefined && Object.prototype.hasOwnProperty.call(currentRecord, f.name)
                ? currentRecord[f.name]
                : undefined;
            const answer = governedFieldChoices(f, props.mode, current, tool, false, props.action);
            if (answer === 'absent') absent.push(f.name);
            else if (answer !== undefined) choices.set(f.name, answer);
        }
        return { choices, absent };
    }, [fieldsList, entityCtx.transitionTools, currentRecord, props.mode, props.action]);
    const [transitionReason, setTransitionReason] = useState<string>('');

    const hiddenFields = useMemo(
        () => new Set([...(props.hiddenFields ?? []), ...governed.absent]),
        [props.hiddenFields, governed.absent],
    );

    // Spec 20260713-rework-website-create — the create-mode RESOLVER validates
    // exactly the fields the create payload will contain (mirrors
    // composeCreatePayload's filter): hidden / readOnly / compute fields are
    // server-derived and never sent, so demanding values for them makes any
    // create form that hides a required field unsubmittable (handleSubmit
    // silently no-ops on errors attached to fields not in the DOM). The pure
    // compileFormSchema util keeps its full-catalog determinism (spec-013
    // FR-F03) — this is a per-form-instance concern, like rendering.
    //
    // An update holds the same way. It sends only what was edited, and a field this form
    // does not let anyone edit can be required and hold nothing here: a read grant withholds it
    // from the fetched record (`authorization` §4), so the Save did nothing and said nothing.
    const resolverFields = useMemo(
        () => fieldsList.filter((f) => !hiddenFields.has(f.name) && !readOnlyFields.has(f.name) && !f.compute),
        [fieldsList, hiddenFields, readOnlyFields],
    );
    // The constraint predicate is INJECTED (spec 20260818-injected-constraint-checker): this
    // package may not import the one that owns it (spec-036 FR-001 / ADR-0093). With no
    // <FieldConstraintProvider> mounted the resolver still compiles — it reports every declared
    // rule as deferred, which the field then discloses.
    const checkConstraints = useFieldConstraintChecker();
    const { t } = useI18n();
    const schema = useMemo(
        () => compileFormSchema(resolverFields, checkConstraints),
        [resolverFields, checkConstraints],
    );

    const defaultValues = useMemo(
        () => composeDefaults(fieldsList, props.mode, props.initialValues, fetchedData),
        [fieldsList, props.mode, props.initialValues, fetchedData],
    );

    const form = useForm({
        defaultValues,
        resolver: zodResolver(schema),
        mode: props.validationMode ?? 'onTouched',
    });

    useEffect(() => {
        if (shouldAutoFetch && fetchedData) {
            form.reset(fetchedData);
        }
        // form is stable across renders; intentionally omitted from deps.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [shouldAutoFetch, fetchedData]);

    const createMutation = useCreateRecord(props.entity);
    const updateMutation = useConsentedUpdateRecord(props.entity, props.recordId ?? '');
    const activeMutation = props.mode === 'create' ? createMutation : updateMutation;
    // An update a `confirm` guard paused, held until the person answers its prompts: the retry
    // re-sends the identical patch with the token, as the token binds it.
    const [paused, setPaused] = useState<{ readonly challenge: ConfirmationChallenge; readonly patch: Record<string, unknown> } | null>(null);
    const [pausedError, setPausedError] = useState<ZarelAPIError | null>(null);

    const [serverError, setServerError] = useState<ServerError | null>(null);
    // Spec-037 / ADR-0094: when submitFn is supplied, the SDK mutation hooks
    // are not invoked, so activeMutation.isPending stays false. Track the
    // override lifecycle locally so isCreating / isUpdating stay accurate.
    const [isSubmittingOverride, setIsSubmittingOverride] = useState<boolean>(false);

    const { mode, onSuccess, onError, onServerError, submitFn, entity, recordId } = props;
    const submit = useCallback(async (): Promise<void> => {
        await form.handleSubmit(async (values) => {
            setServerError(null);
            const payload = mode === 'create'
                ? composeCreatePayload(fieldsList, values, hiddenFields, readOnlyFields)
                : composeUpdatePayload(
                    entityCtx.fields,
                    form.formState.dirtyFields as Record<string, unknown>,
                    hiddenFields,
                    (name) => form.getValues(name),
                );

            // Update no-op when no dirty fields: skip the mutation entirely
            // (applies to both default-path and submitFn override).
            if (mode === 'update' && Object.keys(payload).length === 0) {
                return;
            }

            // A chosen transition that demands a reason is sent with the one typed beside it; the
            // server refuses it `reason_required` without one, so the form says so first.
            const needsReason = [...governed.choices].some(([name, choices]) =>
                chosenTransitionRequiresReason(choices, Object.prototype.hasOwnProperty.call(payload, name) ? payload[name] : undefined));
            if (needsReason) {
                const reason = transitionReason.trim();
                if (reason === '') {
                    setServerError({ message: t('forms.transitionReasonRequired') });
                    return;
                }
                payload.reason = reason;
            }

            // The default path writes through the bare `/runtime/records` surface, which
            // refuses a verb carrying a named action. Say so rather than send a write that cannot
            // succeed — `<EntityForm>` withholds the form up front; a composed provider lands here.
            if (!submitFn && verbRequiresNamedAction(entityCtx.actions, mode)) {
                setServerError({ message: t('forms.verbRequiresNamedAction', { entity }) });
                return;
            }

            try {
                let record: RecordResponse;
                if (submitFn) {
                    setIsSubmittingOverride(true);
                    try {
                        record = await submitFn({ entity, mode, recordId, payload });
                    } finally {
                        setIsSubmittingOverride(false);
                    }
                } else if (mode === 'update') {
                    record = await updateMutation.mutateAsync({ patch: payload });
                } else {
                    record = await createMutation.mutateAsync(payload);
                }
                // The reason went with the transition it was typed for, and is no later one's.
                setTransitionReason('');
                onSuccess?.(record);
            } catch (err) {
                if (mode === 'update' && !submitFn && err instanceof ZarelAPIError && err.confirmation) {
                    setPaused({ challenge: err.confirmation, patch: payload });
                    return;
                }
                const mapper = onServerError ?? defaultServerErrorMapper;
                const mapped = mapper(err);
                if (
                    mapped.field
                    && entityCtx.fields.has(mapped.field)
                    && !hiddenFields.has(mapped.field)
                ) {
                    form.setError(mapped.field, { type: 'server', message: mapped.message });
                } else {
                    // A message the mapper encoded as an issue (e.g. `serverViolation` for a field
                    // this form does not show) is worded here, once, for every alert that renders it.
                    setServerError({ ...mapped, message: translateIssue(mapped.message, t) ?? mapped.message });
                }
                onError?.(err);
            }
        })();
    }, [form, fieldsList, entityCtx.fields, entityCtx.actions, hiddenFields, readOnlyFields, governed.choices, transitionReason, updateMutation, createMutation, mode, onSuccess, onError, onServerError, submitFn, entity, recordId, t]);

    const answerChallenge = async (): Promise<void> => {
        if (paused === null) return;
        setPausedError(null);
        try {
            const record = await updateMutation.mutateAsync({ patch: paused.patch, confirmationToken: paused.challenge.token });
            setPaused(null);
            setTransitionReason('');
            onSuccess?.(record);
        } catch (err) {
            if (err instanceof ZarelAPIError) setPausedError(err);
            else throw err;
        }
    };

    const value: EntityFormContextValue = useMemo(() => ({
        form,
        submit,
        isCreating: props.mode === 'create' && (activeMutation.isPending || isSubmittingOverride),
        isUpdating: props.mode === 'update' && (activeMutation.isPending || isSubmittingOverride),
        isLoadingInitial: shouldAutoFetch && recordQuery.isPending,
        serverError,
        readOnlyFields,
        hiddenFields,
        entity: props.entity,
        mode: props.mode,
        recordId: props.recordId,
        refLabels: fetchedData?.ref_labels as Record<string, RefLabel> | undefined,
        governedChoices: governed.choices,
        transitionReason,
        setTransitionReason,
    }), [
        form,
        submit,
        props.mode,
        props.entity,
        props.recordId,
        activeMutation.isPending,
        isSubmittingOverride,
        shouldAutoFetch,
        recordQuery.isPending,
        serverError,
        readOnlyFields,
        hiddenFields,
        fetchedData,
        governed.choices,
        transitionReason,
    ]);

    return (
        <EntityFormContext.Provider value={value}>
            {props.children}
            {paused !== null && (
                <ActionConfirmDialog
                    open
                    onOpenChange={() => {
                        setPaused(null);
                        setPausedError(null);
                    }}
                    guards={paused.challenge.guards}
                    onConfirm={answerChallenge}
                    serverError={pausedError}
                    submitting={updateMutation.isPending}
                />
            )}
        </EntityFormContext.Provider>
    );
}

export function EntityFormProvider(props: EntityFormProviderProps): React.JSX.Element {
    const outerEntityCtx = useContext(EntityContext);
    // Auto-mount <EntityProvider> if not already in scope (or if outer scope
    // is for a different entity). FR-B10 + research R8.
    if (!outerEntityCtx || outerEntityCtx.entity !== props.entity) {
        return (
            <EntityProvider entity={props.entity}>
                <EntityFormProviderInner {...props} />
            </EntityProvider>
        );
    }
    return <EntityFormProviderInner {...props} />;
}
