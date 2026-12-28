// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * StateMachineFormProvider.
 *
 * Loads the state-machine subschema from the field PATCH route (the state machine lives inside
 * an entity field record, not on its own top-level resource). The
 * submitFn override lets dashboards integrate with their own confirm-
 * then-save flow.
 *
 * Layout persistence is part of the same PATCH body (i18n.layout sibling).
 */
import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import type { ServerError } from '../server-errors/types.js';
import {
    useAuthRevokedDraftRecovery,
    isAuthRevokedError,
    type AuthRevokedDraftRecoveryReturn,
} from './use-auth-revoked-draft-recovery.js';
import { useSubmitRefusal } from './use-submit-refusal.js';
import type { StateMachineEdit } from './types.js';

export type StateMachineSubmitFn = (input: StateMachineEdit) => Promise<StateMachineEdit>;

export interface StateMachineFormProviderProps {
    readonly entity: string;
    readonly field: string;
    readonly initialValue: StateMachineEdit;
    readonly submitFn?: StateMachineSubmitFn;
    readonly onSuccess?: (saved: StateMachineEdit) => void;
    readonly onCancel?: () => void;
    readonly children: React.ReactNode;
}

export interface StateMachineFormContextValue {
    readonly value: StateMachineEdit;
    readonly setValue: React.Dispatch<React.SetStateAction<StateMachineEdit>>;
    readonly submit: () => Promise<void>;
    readonly cancel: () => void;
    readonly isSubmitting: boolean;
    readonly draftRecovery: AuthRevokedDraftRecoveryReturn<StateMachineEdit>;
    /** Why the last submit was refused, or `null` (`useSubmitRefusal`). */
    readonly serverError: ServerError | null;
}

const StateMachineFormContext = React.createContext<StateMachineFormContextValue | undefined>(undefined);

export function useStateMachineForm(): StateMachineFormContextValue {
    const ctx = React.useContext(StateMachineFormContext);
    if (!ctx) throw new Error('useStateMachineForm must be inside <StateMachineFormProvider>');
    return ctx;
}

export function StateMachineFormProvider(props: StateMachineFormProviderProps): React.ReactElement {
    const [value, setValue] = React.useState<StateMachineEdit>(props.initialValue);
    const draftRecovery = useAuthRevokedDraftRecovery<StateMachineEdit>();

    const mutation = useMutation({
        mutationFn: async (input: StateMachineEdit): Promise<StateMachineEdit> => {
            if (!props.submitFn) {
                throw new Error('state-machine.submitFn required (default fetcher is the entity field PATCH route)');
            }
            return await props.submitFn(input);
        },
    });

    const refusal = useSubmitRefusal();
    const { refused, clear } = refusal;
    const submit = React.useCallback(async (): Promise<void> => {
        clear();
        try {
            const saved = await mutation.mutateAsync(value);
            props.onSuccess?.(saved);
        } catch (err) {
            if (isAuthRevokedError(err)) {
                draftRecovery.markRevoked(value);
                return;
            }
            refused(err);
            throw err;
        }
    }, [mutation, value, props, draftRecovery, refused, clear]);

    const cancel = React.useCallback(() => {
        setValue(props.initialValue);
        clear();
        props.onCancel?.();
    }, [props, clear]);

    const ctx = React.useMemo<StateMachineFormContextValue>(
        () => ({
            value,
            setValue,
            submit,
            cancel,
            isSubmitting: mutation.isPending,
            draftRecovery,
            serverError: refusal.serverError,
        }),
        [value, submit, cancel, mutation.isPending, draftRecovery, refusal.serverError],
    );

    return <StateMachineFormContext.Provider value={ctx}>{props.children}</StateMachineFormContext.Provider>;
}
