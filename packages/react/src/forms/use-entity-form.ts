// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Public hook returning RHF's UseFormReturn extended with M2 extras.
// Spec 013 FR-B04, FR-B07.
//
// Identity invariant: the returned object IS-A real UseFormReturn — every
// RHF method (setValue, getValues, watch, formState, reset, handleSubmit,
// register, control, ...) is preserved by spreading. Consumers can pass
// the return value directly to RHF's <FormProvider> without unwrapping.

import type { FieldValues, UseFormReturn } from 'react-hook-form';
import type { ServerError } from '../server-errors/types.js';
import { useEntityFormContext } from './entity-form-context.js';

export type UseEntityFormReturn<TFieldValues extends FieldValues = FieldValues> =
    UseFormReturn<TFieldValues> & {
        submit: () => Promise<void>;
        isCreating: boolean;
        isUpdating: boolean;
        isLoadingInitial: boolean;
        serverError: ServerError | null;
    };

export function useEntityForm<TFieldValues extends FieldValues = FieldValues>():
    UseEntityFormReturn<TFieldValues> {
    const ctx = useEntityFormContext<TFieldValues>();
    return {
        ...ctx.form,
        submit: ctx.submit,
        isCreating: ctx.isCreating,
        isUpdating: ctx.isUpdating,
        isLoadingInitial: ctx.isLoadingInitial,
        serverError: ctx.serverError,
    };
}
